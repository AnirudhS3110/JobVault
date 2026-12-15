import type dns from 'node:dns';
import { describe, expect, it, vi } from 'vitest';
import {
  createGuardedLookup,
  resolvePublicAddresses,
  UnsafeAddressError,
  type ResolveHost,
} from './guarded-dns.js';

function resolverReturning(...addresses: string[]): ReturnType<typeof vi.fn<ResolveHost>> {
  return vi.fn<ResolveHost>().mockResolvedValue(addresses);
}

type LookupResult = { error: NodeJS.ErrnoException | null; address: unknown; family: number | undefined };

function runLookup(
  lookup: ReturnType<typeof createGuardedLookup>,
  hostname: string,
  options: dns.LookupOptions,
): Promise<LookupResult> {
  return new Promise((resolve) => {
    lookup(hostname, options, (error, address, family) => resolve({ error, address, family }));
  });
}

describe('resolvePublicAddresses', () => {
  it('returns the addresses when every one is public', async () => {
    const resolveHost = resolverReturning('93.184.216.34', '2606:2800:220:1::1');

    await expect(resolvePublicAddresses('example.com', { resolveHost })).resolves.toEqual([
      '93.184.216.34',
      '2606:2800:220:1::1',
    ]);
  });

  it.each([
    ['all private', ['10.0.0.5']],
    ['loopback', ['127.0.0.1']],
    ['metadata address', ['169.254.169.254']],
    ['IPv6 loopback', ['::1']],
    ['mapped private IPv4', ['::ffff:192.168.1.1']],
    ['one private among public ones', ['93.184.216.34', '10.0.0.5']],
    ['private listed first', ['10.0.0.5', '93.184.216.34']],
  ])('refuses a host that resolves to %s', async (_label, addresses) => {
    const resolveHost = resolverReturning(...addresses);

    await expect(resolvePublicAddresses('evil.example', { resolveHost })).rejects.toBeInstanceOf(
      UnsafeAddressError,
    );
  });

  it('refuses a host that resolves to nothing', async () => {
    await expect(resolvePublicAddresses('empty.example', { resolveHost: resolverReturning() })).rejects.toBeInstanceOf(
      UnsafeAddressError,
    );
  });

  it('judges a literal IP address directly, without asking DNS', async () => {
    const resolveHost = resolverReturning('10.0.0.5');

    await expect(resolvePublicAddresses('8.8.8.8', { resolveHost })).resolves.toEqual(['8.8.8.8']);
    await expect(resolvePublicAddresses('127.0.0.1', { resolveHost })).rejects.toBeInstanceOf(UnsafeAddressError);
    expect(resolveHost).not.toHaveBeenCalled();
  });

  it('lets the DNS error through when the name does not exist', async () => {
    const notFound = Object.assign(new Error('getaddrinfo ENOTFOUND nope.example'), { code: 'ENOTFOUND' });
    const resolveHost = vi.fn<ResolveHost>().mockRejectedValue(notFound);

    await expect(resolvePublicAddresses('nope.example', { resolveHost })).rejects.toMatchObject({ code: 'ENOTFOUND' });
  });

  it('uses a custom address policy when one is given (local test fixtures)', async () => {
    const resolveHost = resolverReturning('127.0.0.1');
    const isAddressAllowed = (address: string): boolean => address === '127.0.0.1';

    await expect(resolvePublicAddresses('fixture.test', { resolveHost, isAddressAllowed })).resolves.toEqual([
      '127.0.0.1',
    ]);
  });

  it('does not put the resolved address in the error message', async () => {
    const resolveHost = resolverReturning('10.1.2.3');

    const error = await resolvePublicAddresses('evil.example', { resolveHost }).catch((err: unknown) => err);

    expect((error as Error).message).not.toContain('10.1.2.3');
  });
});

describe('createGuardedLookup', () => {
  it('hands back every validated address when asked for all of them', async () => {
    const lookup = createGuardedLookup({ resolveHost: resolverReturning('93.184.216.34', '2606:2800:220:1::1') });

    const result = await runLookup(lookup, 'example.com', { all: true });

    expect(result.error).toBeNull();
    expect(result.address).toEqual([
      { address: '93.184.216.34', family: 4 },
      { address: '2606:2800:220:1::1', family: 6 },
    ]);
  });

  it('hands back one address and its family otherwise', async () => {
    const lookup = createGuardedLookup({ resolveHost: resolverReturning('93.184.216.34') });

    const result = await runLookup(lookup, 'example.com', {});

    expect(result).toMatchObject({ error: null, address: '93.184.216.34', family: 4 });
  });

  it.each([
    [4, '93.184.216.34'],
    [6, '2606:2800:220:1::1'],
  ])('honours family %s', async (family, expected) => {
    const lookup = createGuardedLookup({ resolveHost: resolverReturning('93.184.216.34', '2606:2800:220:1::1') });

    const result = await runLookup(lookup, 'example.com', { family });

    expect(result.address).toBe(expected);
  });

  it('fails with ERR_ADDRESS_NOT_ALLOWED instead of returning a private address', async () => {
    const lookup = createGuardedLookup({ resolveHost: resolverReturning('127.0.0.1') });

    const result = await runLookup(lookup, 'evil.example', { all: true });

    expect(result.error).toMatchObject({ code: 'ERR_ADDRESS_NOT_ALLOWED' });
    expect(result.address).toBe(''); // never a usable address when the lookup fails
  });

  it('passes a DNS failure through with its code', async () => {
    const notFound = Object.assign(new Error('getaddrinfo ENOTFOUND nope.example'), { code: 'ENOTFOUND' });
    const lookup = createGuardedLookup({ resolveHost: vi.fn<ResolveHost>().mockRejectedValue(notFound) });

    const result = await runLookup(lookup, 'nope.example', {});

    expect(result.error).toMatchObject({ code: 'ENOTFOUND' });
  });

  it('resolves exactly once per lookup and returns only what it validated (no rebinding window)', async () => {
    // A rebinding host answers with a public address first and a private one afterwards.
    const resolveHost = vi
      .fn<ResolveHost>()
      .mockResolvedValueOnce(['93.184.216.34'])
      .mockResolvedValueOnce(['127.0.0.1']);
    const lookup = createGuardedLookup({ resolveHost });

    const first = await runLookup(lookup, 'rebind.example', { all: true });
    const second = await runLookup(lookup, 'rebind.example', { all: true });

    expect(first.address).toEqual([{ address: '93.184.216.34', family: 4 }]);
    expect(second.error).toMatchObject({ code: 'ERR_ADDRESS_NOT_ALLOWED' });
    expect(resolveHost).toHaveBeenCalledTimes(2); // once per lookup, never a hidden second query
  });
});
