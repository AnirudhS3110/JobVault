import { CRAWLER_TOKEN, guardedGet, type GuardedGetOptions, type GuardedResponse } from './guarded-http.js';
import { isPathAllowed, parseRobots, type RobotsRules } from './robots.parser.js';
import { checkUrl, type UrlGuardOptions } from './url-guard.js';

/**
 * Decides whether the site allows us to open a page (docs/DECISIONS.md J2). Permission must be
 * established, not assumed: apart from "robots.txt does not exist" (404 or 410), anything that
 * prevents a reliable answer refuses the page ("fail closed").
 *
 * How the worker maps a refusal to a task error:
 * - RESTRICTED_SITE, DISALLOWED_BY_ROBOTS and UNVERIFIABLE become `SITE_RESTRICTED`;
 * - URL_NOT_ALLOWED becomes `URL_BLOCKED`.
 */
export type RobotsDecision =
  | { allowed: true }
  | {
      allowed: false;
      reason: 'RESTRICTED_SITE' | 'URL_NOT_ALLOWED' | 'DISALLOWED_BY_ROBOTS' | 'UNVERIFIABLE';
    };

export interface RobotsCheckerOptions {
  /** URL rules for the page and for the robots.txt fetch (extra restricted domains, ports). */
  url?: UrlGuardOptions;
  /** Passed to the robots.txt fetch: timeout, size cap, DNS, TLS. */
  fetch?: Omit<GuardedGetOptions, 'url'>;
  /** Replaces the robots.txt fetch. Tests only. */
  fetchRobots?: (robotsUrl: string) => Promise<GuardedResponse>;
  /** How long a successful answer is reused. Default 1 hour. */
  ttlMs?: number;
  /** How many origins are remembered. Default 500. */
  maxOrigins?: number;
  now?: () => number;
}

interface CacheEntry {
  rules: RobotsRules;
  expiresAt: number;
}

const NO_RULES: RobotsRules = { groups: [] };
const REFUSED = { allowed: false, reason: 'UNVERIFIABLE' } as const;

function looksLikeHtml(body: string): boolean {
  return /^\s*<(!doctype\s+html|html|head|body)\b/i.test(body);
}

/** The rules in a robots.txt response, or null when the response cannot be relied on. */
function rulesFromResponse(response: GuardedResponse): RobotsRules | null {
  // 404 and 410 mean the site publishes no robots.txt, which RFC 9309 treats as no restriction.
  if (response.status === 404 || response.status === 410) {
    return NO_RULES;
  }
  const contentType = (response.contentType ?? '').toLowerCase();
  if (
    response.status !== 200 ||
    !contentType.startsWith('text/') ||
    contentType.startsWith('text/html') ||
    looksLikeHtml(response.body)
  ) {
    return null;
  }
  try {
    return parseRobots(response.body);
  } catch {
    return null;
  }
}

export function createRobotsChecker(options: RobotsCheckerOptions = {}): {
  check(rawUrl: string): Promise<RobotsDecision>;
} {
  const ttlMs = options.ttlMs ?? 60 * 60 * 1000;
  const maxOrigins = options.maxOrigins ?? 500;
  const now = options.now ?? Date.now;
  const fetchRobots =
    options.fetchRobots ?? ((robotsUrl: string) => guardedGet(robotsUrl, { ...options.fetch, url: options.url }));

  // Insertion order is age order, so the first key is the oldest. Failures are never stored.
  const cache = new Map<string, CacheEntry>();

  async function rulesFor(origin: string): Promise<RobotsRules | null> {
    const cached = cache.get(origin);
    if (cached && cached.expiresAt > now()) {
      return cached.rules;
    }
    cache.delete(origin);

    let rules: RobotsRules | null;
    try {
      rules = rulesFromResponse(await fetchRobots(`${origin}/robots.txt`));
    } catch {
      rules = null; // unreachable, blocked, too slow, too large, ...: permission is not established
    }
    if (rules) {
      cache.set(origin, { rules, expiresAt: now() + ttlMs });
      if (cache.size > maxOrigins) {
        const oldest = cache.keys().next().value;
        if (oldest !== undefined) {
          cache.delete(oldest);
        }
      }
    }
    return rules;
  }

  return {
    async check(rawUrl: string): Promise<RobotsDecision> {
      const checked = checkUrl(rawUrl, options.url);
      if (!checked.ok) {
        return {
          allowed: false,
          reason: checked.reason === 'SITE_RESTRICTED' ? 'RESTRICTED_SITE' : 'URL_NOT_ALLOWED',
        };
      }

      const rules = await rulesFor(checked.url.origin);
      if (rules === null) {
        return REFUSED;
      }
      return isPathAllowed(rules, CRAWLER_TOKEN, checked.url.pathname + checked.url.search)
        ? { allowed: true }
        : { allowed: false, reason: 'DISALLOWED_BY_ROBOTS' };
    },
  };
}
