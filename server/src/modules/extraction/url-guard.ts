import { isIP } from 'node:net';
import { isPublicIpAddress } from './ip-address.js';

/**
 * The first line of defence for URL extraction (docs/DECISIONS.md J1, J6): which URLs may be
 * submitted and, later, followed. It is pure: it does no DNS and no network access. The worker
 * adds DNS validation (`guarded-dns.ts`) on top of it.
 */

/**
 * Sites we never extract from automatically (V1 decision J1). The list cannot be shortened by
 * configuration; `EXTRACTION_BLOCKED_DOMAINS` can only add to it. `lnkd.in` is LinkedIn's
 * short-link domain.
 */
export const BUILT_IN_RESTRICTED_DOMAINS = ['linkedin.com', 'lnkd.in'] as const;

const DEFAULT_ALLOWED_PORTS: ReadonlySet<string> = new Set(['80', '443']);

export type UrlRejectionReason =
  | 'INVALID_URL'
  | 'UNSAFE_SCHEME'
  | 'HAS_CREDENTIALS'
  | 'PORT_NOT_ALLOWED'
  | 'BLOCKED_HOSTNAME'
  | 'NON_PUBLIC_ADDRESS'
  | 'SITE_RESTRICTED';

export type UrlCheck =
  | { ok: true; url: URL; hostname: string }
  | { ok: false; reason: UrlRejectionReason };

export interface UrlGuardOptions {
  /** Domains to refuse in addition to the built-in list. Subdomains are included. */
  extraRestrictedDomains?: readonly string[];
  /** Ports that may be contacted. Defaults to 80 and 443; tests that use a local server widen it. */
  allowedPorts?: ReadonlySet<string>;
}

/** Lower-case host name without IPv6 brackets or a trailing dot. */
function normalizeHostname(hostname: string): string {
  const lower = hostname.toLowerCase();
  const unbracketed = lower.startsWith('[') && lower.endsWith(']') ? lower.slice(1, -1) : lower;
  return unbracketed.endsWith('.') ? unbracketed.slice(0, -1) : unbracketed;
}

/** True if the host is, or is a subdomain of, a built-in or configured restricted domain. */
export function isRestrictedDomain(hostname: string, extraDomains: readonly string[] = []): boolean {
  const host = normalizeHostname(hostname);
  return [...BUILT_IN_RESTRICTED_DOMAINS, ...extraDomains].some(
    (domain) => host === domain || host.endsWith(`.${domain}`),
  );
}

/** Names that can only refer to this machine or a private network. */
function isBlockedHostname(host: string): boolean {
  return (
    !host.includes('.') || // a single label ("intranet", "db") is a local name
    host === 'localhost' ||
    host.endsWith('.localhost') ||
    host.endsWith('.local') ||
    host.endsWith('.internal')
  );
}

/**
 * Checks a submitted or redirected URL: scheme, credentials, restricted domains, port, and host
 * names or literal IP addresses that are never public. The WHATWG URL parser first turns
 * decimal, hex, octal and short IPv4 forms (such as `2130706433` or `127.1`) into dotted form,
 * so those are judged as the addresses they really are.
 */
export function checkUrl(rawUrl: string, options: UrlGuardOptions = {}): UrlCheck {
  let url: URL;
  try {
    url = new URL(rawUrl.trim());
  } catch {
    return { ok: false, reason: 'INVALID_URL' };
  }

  if (url.protocol !== 'http:' && url.protocol !== 'https:') {
    return { ok: false, reason: 'UNSAFE_SCHEME' };
  }
  if (url.username !== '' || url.password !== '') {
    return { ok: false, reason: 'HAS_CREDENTIALS' };
  }

  const hostname = normalizeHostname(url.hostname);
  if (hostname === '') {
    return { ok: false, reason: 'INVALID_URL' };
  }
  if (isRestrictedDomain(hostname, options.extraRestrictedDomains)) {
    return { ok: false, reason: 'SITE_RESTRICTED' };
  }

  // An empty port means the scheme's default (80 or 443), which is allowed.
  const allowedPorts = options.allowedPorts ?? DEFAULT_ALLOWED_PORTS;
  if (url.port !== '' && !allowedPorts.has(url.port)) {
    return { ok: false, reason: 'PORT_NOT_ALLOWED' };
  }

  if (isIP(hostname) !== 0) {
    return isPublicIpAddress(hostname) ? { ok: true, url, hostname } : { ok: false, reason: 'NON_PUBLIC_ADDRESS' };
  }
  if (isBlockedHostname(hostname)) {
    return { ok: false, reason: 'BLOCKED_HOSTNAME' };
  }
  return { ok: true, url, hostname };
}

const DOMAIN_PATTERN = /^(?=.{1,253}$)([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?$/;

/**
 * Parses the comma-separated `EXTRACTION_BLOCKED_DOMAINS` value. Entries are lower-cased and a
 * leading `*.` or `.` and a trailing dot are removed. An invalid entry throws, because silently
 * dropping a restriction would weaken it.
 */
export function parseRestrictedDomainList(value: string | undefined): string[] {
  const domains = new Set<string>();
  for (const entry of (value ?? '').split(',')) {
    const cleaned = entry
      .trim()
      .toLowerCase()
      .replace(/^\*?\./, '')
      .replace(/\.$/, '');
    if (cleaned === '') {
      continue;
    }
    if (!DOMAIN_PATTERN.test(cleaned)) {
      throw new Error(`Invalid restricted domain in EXTRACTION_BLOCKED_DOMAINS: "${entry.trim()}"`);
    }
    domains.add(cleaned);
  }
  return [...domains];
}
