import dns from 'node:dns';
import { isIP, type LookupFunction } from 'node:net';
import { isPublicIpAddress } from './ip-address.js';

/**
 * DNS resolution that refuses non-public answers, and the single "pinned" lookup used for every
 * connection the extraction code makes itself (the robots.txt fetch now, the browser proxy later;
 * docs/DECISIONS.md J6).
 *
 * "Pinned" means: the lookup resolves the name once, validates every answer, and hands the
 * connection only those validated addresses. The connection cannot trigger a second, different
 * resolution, which is what DNS rebinding relies on.
 */

/** Resolves a host name to all of its addresses. Injected in tests. */
export type ResolveHost = (hostname: string) => Promise<readonly string[]>;
/** Decides whether an address may be contacted. Defaults to "globally routable unicast". */
export type AddressPolicy = (address: string) => boolean;

export interface GuardedDnsDeps {
  resolveHost?: ResolveHost;
  isAddressAllowed?: AddressPolicy;
}

export class UnsafeAddressError extends Error {
  readonly code = 'ERR_ADDRESS_NOT_ALLOWED';

  constructor(hostname: string) {
    // The address itself is left out: it can reveal what is inside a private network.
    super(`Host "${hostname}" does not resolve to a public address`);
    this.name = 'UnsafeAddressError';
  }
}

export const systemResolveHost: ResolveHost = async (hostname) => {
  const answers = await dns.promises.lookup(hostname, { all: true, verbatim: true });
  return answers.map((answer) => answer.address);
};

/**
 * Resolves `hostname` and returns its addresses only if every one is allowed. A literal IP address
 * is judged directly. One bad address among good ones refuses the whole host, because the
 * connection could otherwise land on it.
 */
export async function resolvePublicAddresses(hostname: string, deps: GuardedDnsDeps = {}): Promise<string[]> {
  const resolveHost = deps.resolveHost ?? systemResolveHost;
  const isAddressAllowed = deps.isAddressAllowed ?? isPublicIpAddress;

  const bare = hostname.startsWith('[') && hostname.endsWith(']') ? hostname.slice(1, -1) : hostname;
  const addresses = isIP(bare) !== 0 ? [bare] : await resolveHost(hostname);

  if (addresses.length === 0 || !addresses.every((address) => isAddressAllowed(address))) {
    throw new UnsafeAddressError(hostname);
  }
  return [...addresses];
}

function wantedFamily(family: dns.LookupOptions['family']): 0 | 4 | 6 {
  if (family === 4 || family === 'IPv4') {
    return 4;
  }
  if (family === 6 || family === 'IPv6') {
    return 6;
  }
  return 0;
}

function toErrno(error: unknown): NodeJS.ErrnoException {
  return error instanceof Error ? error : new Error('DNS lookup failed');
}

/**
 * A `lookup` function for `http.request`, `https.request` and `net.connect`. Validates the
 * answers as `resolvePublicAddresses` does and fails the connection with
 * `ERR_ADDRESS_NOT_ALLOWED` rather than ever returning a non-public address.
 */
export function createGuardedLookup(deps: GuardedDnsDeps = {}): LookupFunction {
  return (hostname, options, callback) => {
    resolvePublicAddresses(hostname, deps).then(
      (addresses) => {
        const family = wantedFamily(options.family);
        const entries = addresses
          .map((address) => ({ address, family: isIP(address) }))
          .filter((entry) => family === 0 || entry.family === family);

        const [first] = entries;
        if (!first) {
          callback(toErrno(new UnsafeAddressError(hostname)), '', 0);
        } else if (options.all) {
          callback(null, entries);
        } else {
          callback(null, first.address, first.family);
        }
      },
      (error: unknown) => callback(toErrno(error), '', 0),
    );
  };
}
