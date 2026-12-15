/**
 * A small robots.txt parser and matcher following RFC 9309 (docs/DECISIONS.md J2).
 *
 * robots.txt is written by whoever runs the site we are visiting, so it is untrusted input:
 * matching never uses a regular expression built from it (no catastrophic backtracking), and a
 * file that is too large or complex to handle safely is refused (`RobotsParseError`) rather than
 * partly applied. The caller treats that as "permission cannot be established".
 */

export class RobotsParseError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'RobotsParseError';
  }
}

const MAX_RULES = 5000;
const MAX_PATTERN_LENGTH = 2048;
const MAX_WILDCARDS_PER_PATTERN = 16;

interface Rule {
  allow: boolean;
  pattern: string;
}

interface Group {
  agents: string[];
  rules: Rule[];
}

export interface RobotsRules {
  groups: readonly Group[];
}

/**
 * Makes equivalent spellings of a path compare equal: non-ASCII characters become UTF-8
 * percent-escapes, escapes of unreserved characters are decoded, and the remaining escapes use
 * upper-case hex. An escaped slash stays an escape, so "/a%2Fb" is not "/a/b".
 */
function normalizeEscapes(value: string): string {
  // encodeURIComponent throws on a lone surrogate, so replace those first.
  const wellFormed = value.replace(/[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/g, '�');
  let encoded = '';
  for (const char of wellFormed) {
    encoded += (char.codePointAt(0) ?? 0) > 127 ? encodeURIComponent(char) : char;
  }
  return encoded.replace(/%([0-9a-fA-F]{2})/g, (_match, hex: string) => {
    const char = String.fromCharCode(parseInt(hex, 16));
    return /[A-Za-z0-9\-._~]/.test(char) ? char : `%${hex.toUpperCase()}`;
  });
}

function stripBom(text: string): string {
  return text.charCodeAt(0) === 0xfeff ? text.slice(1) : text;
}

/** The product token of a User-agent line, lower-cased, without a "/version" suffix. */
function productToken(value: string): string {
  return (value.split('/')[0] ?? '').trim().toLowerCase();
}

export function parseRobots(text: string): RobotsRules {
  const groups: Group[] = [];
  let current: Group | null = null;
  let lastLineWasAgent = false;
  let ruleCount = 0;

  for (const rawLine of stripBom(text).split(/\r\n|\r|\n/)) {
    const line = rawLine.replace(/#.*$/, '');
    const colon = line.indexOf(':');
    if (colon < 0) {
      continue;
    }
    const field = line.slice(0, colon).trim().toLowerCase();
    const value = line.slice(colon + 1).trim();

    if (field === 'user-agent') {
      // Consecutive User-agent lines share one group; a new group starts after any rule.
      if (current === null || !lastLineWasAgent) {
        current = { agents: [], rules: [] };
        groups.push(current);
      }
      current.agents.push(productToken(value));
      lastLineWasAgent = true;
    } else if (field === 'allow' || field === 'disallow') {
      lastLineWasAgent = false;
      // An empty value is "no restriction" (Disallow:) or meaningless (Allow:); a rule that does
      // not start like a path is invalid. Neither adds a rule. Rules before any group are ignored.
      if (current === null || value === '' || (!value.startsWith('/') && !value.startsWith('*'))) {
        continue;
      }
      ruleCount += 1;
      if (ruleCount > MAX_RULES) {
        throw new RobotsParseError('robots.txt has too many rules');
      }
      if (value.length > MAX_PATTERN_LENGTH) {
        throw new RobotsParseError('robots.txt has a rule that is too long');
      }
      if (value.split('*').length - 1 > MAX_WILDCARDS_PER_PATTERN) {
        throw new RobotsParseError('robots.txt has a rule with too many wildcards');
      }
      current.rules.push({ allow: field === 'allow', pattern: normalizeEscapes(value) });
    }
    // Any other field (Sitemap, Crawl-delay, ...) is ignored and does not end the current group.
  }
  return { groups };
}

/**
 * Prefix match where `*` matches any run of characters and a trailing `$` anchors the end.
 * Iterative with a single backtrack point per `*`, so the work is bounded by
 * pattern length x path length even for hostile patterns.
 */
function matchesPattern(pattern: string, path: string): boolean {
  const anchored = pattern.endsWith('$');
  const body = anchored ? pattern.slice(0, -1) : pattern;
  let p = 0;
  let s = 0;
  let starP = -1;
  let starS = 0;

  for (;;) {
    if (p === body.length && (!anchored || s === path.length)) {
      return true;
    }
    if (p < body.length && body[p] === '*') {
      starP = p;
      p += 1;
      starS = s;
    } else if (p < body.length && s < path.length && body[p] === path[s]) {
      p += 1;
      s += 1;
    } else if (starP !== -1 && starS < path.length) {
      starS += 1;
      p = starP + 1;
      s = starS;
    } else {
      return false;
    }
  }
}

/** Rules for a crawler: the groups that name it, else the `*` groups, else none. */
function rulesFor(rules: RobotsRules, agentToken: string): Rule[] {
  const named = rules.groups.filter((group) => group.agents.includes(agentToken));
  const chosen = named.length > 0 ? named : rules.groups.filter((group) => group.agents.includes('*'));
  return chosen.flatMap((group) => group.rules);
}

/**
 * Whether `agentToken` may fetch `pathAndQuery` (for example "/careers/1?ref=x"). The longest
 * matching rule wins and Allow wins a tie; with no matching rule the path is allowed.
 */
export function isPathAllowed(rules: RobotsRules, agentToken: string, pathAndQuery: string): boolean {
  const path = normalizeEscapes(pathAndQuery);
  let best: Rule | null = null;

  for (const rule of rulesFor(rules, agentToken.toLowerCase())) {
    if (!matchesPattern(rule.pattern, path)) {
      continue;
    }
    if (
      best === null ||
      rule.pattern.length > best.pattern.length ||
      (rule.pattern.length === best.pattern.length && rule.allow && !best.allow)
    ) {
      best = rule;
    }
  }
  return best === null || best.allow;
}
