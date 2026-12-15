import { afterEach, describe, expect, it, vi } from 'vitest';
import { startFixtureServer, type FixtureHandler, type FixtureServer } from '../../test/fixture-server.js';
import type { ResolveHost } from './guarded-dns.js';
import { GuardedFetchError, type GuardedResponse } from './guarded-http.js';
import { createRobotsChecker } from './robots.service.js';

type FetchRobots = (robotsUrl: string) => Promise<GuardedResponse>;

function response(overrides: Partial<GuardedResponse> = {}): GuardedResponse {
  return {
    status: 200,
    contentType: 'text/plain; charset=utf-8',
    body: 'User-agent: *\nDisallow: /private',
    finalUrl: 'https://example.com/robots.txt',
    ...overrides,
  };
}

function checkerWith(fetchRobots: FetchRobots, extra: { now?: () => number; ttlMs?: number; maxOrigins?: number } = {}) {
  return createRobotsChecker({ fetchRobots, ...extra });
}

describe('robots checker: decisions', () => {
  it('allows a page the robots.txt does not disallow, and fetches robots.txt from the same origin', async () => {
    const fetchRobots = vi.fn<FetchRobots>().mockResolvedValue(response());
    const checker = checkerWith(fetchRobots);

    await expect(checker.check('https://example.com/careers/1?ref=x')).resolves.toEqual({ allowed: true });
    expect(fetchRobots).toHaveBeenCalledWith('https://example.com/robots.txt');
  });

  it('refuses a disallowed path', async () => {
    const checker = checkerWith(vi.fn<FetchRobots>().mockResolvedValue(response()));

    await expect(checker.check('https://example.com/private/job')).resolves.toEqual({
      allowed: false,
      reason: 'DISALLOWED_BY_ROBOTS',
    });
  });

  it('judges the path and query together', async () => {
    const body = 'User-agent: *\nDisallow: /*?session=';
    const checker = checkerWith(vi.fn<FetchRobots>().mockResolvedValue(response({ body })));

    await expect(checker.check('https://example.com/job?session=1')).resolves.toMatchObject({ allowed: false });
    await expect(checker.check('https://example.com/job?id=1')).resolves.toEqual({ allowed: true });
  });

  it('uses the group written for our crawler', async () => {
    const body = 'User-agent: *\nDisallow: /\n\nUser-agent: JobVaultBot\nAllow: /';
    const checker = checkerWith(vi.fn<FetchRobots>().mockResolvedValue(response({ body })));

    await expect(checker.check('https://example.com/jobs/1')).resolves.toEqual({ allowed: true });
  });

  it.each([404, 410])('treats %s as "no robots.txt", which means no restriction', async (status) => {
    const checker = checkerWith(vi.fn<FetchRobots>().mockResolvedValue(response({ status, body: 'gone' })));

    await expect(checker.check('https://example.com/jobs/1')).resolves.toEqual({ allowed: true });
  });

  it('treats an empty robots.txt as no restriction', async () => {
    const checker = checkerWith(vi.fn<FetchRobots>().mockResolvedValue(response({ body: '' })));

    await expect(checker.check('https://example.com/jobs/1')).resolves.toEqual({ allowed: true });
  });
});

describe('robots checker: fails closed when permission cannot be established', () => {
  it.each([400, 401, 403, 405, 429, 451, 500, 502, 503, 301, 302])(
    'refuses when robots.txt answers %s',
    async (status) => {
      const checker = checkerWith(vi.fn<FetchRobots>().mockResolvedValue(response({ status })));

      await expect(checker.check('https://example.com/jobs/1')).resolves.toEqual({
        allowed: false,
        reason: 'UNVERIFIABLE',
      });
    },
  );

  it.each([
    ['an HTML content type', { contentType: 'text/html; charset=utf-8' }],
    ['a JSON content type', { contentType: 'application/json' }],
    ['a binary content type', { contentType: 'application/octet-stream' }],
    ['no content type', { contentType: null }],
    ['an HTML page served as text/plain', { body: '<!DOCTYPE html><html><body>Not found</body></html>' }],
    ['an HTML page with leading whitespace', { body: '\n  <html lang="en">' }],
  ])('refuses a robots.txt that is %s', async (_label, overrides) => {
    const checker = checkerWith(vi.fn<FetchRobots>().mockResolvedValue(response(overrides)));

    await expect(checker.check('https://example.com/jobs/1')).resolves.toEqual({
      allowed: false,
      reason: 'UNVERIFIABLE',
    });
  });

  it.each([
    'RESTRICTED_SITE',
    'URL_NOT_ALLOWED',
    'ADDRESS_NOT_ALLOWED',
    'TIMEOUT',
    'TOO_LARGE',
    'TOO_MANY_REDIRECTS',
    'UNSUPPORTED_ENCODING',
    'NETWORK_ERROR',
  ] as const)('refuses when the robots.txt fetch fails with %s', async (kind) => {
    const checker = checkerWith(vi.fn<FetchRobots>().mockRejectedValue(new GuardedFetchError(kind, 'failed')));

    await expect(checker.check('https://example.com/jobs/1')).resolves.toEqual({
      allowed: false,
      reason: 'UNVERIFIABLE',
    });
  });

  it('refuses when the fetch fails in any unexpected way', async () => {
    const checker = checkerWith(vi.fn<FetchRobots>().mockRejectedValue(new TypeError('boom')));

    await expect(checker.check('https://example.com/jobs/1')).resolves.toEqual({
      allowed: false,
      reason: 'UNVERIFIABLE',
    });
  });

  it('refuses a robots.txt it cannot parse safely (too many rules)', async () => {
    const body = `User-agent: *\n${'Disallow: /x\n'.repeat(5001)}`;
    const checker = checkerWith(vi.fn<FetchRobots>().mockResolvedValue(response({ body })));

    await expect(checker.check('https://example.com/jobs/1')).resolves.toEqual({
      allowed: false,
      reason: 'UNVERIFIABLE',
    });
  });
});

describe('robots checker: URLs refused before anything is fetched', () => {
  it.each(['https://www.linkedin.com/jobs/view/1/', 'https://lnkd.in/abc', 'https://in.linkedin.com/jobs'])(
    'refuses %s as a restricted site',
    async (url) => {
      const fetchRobots = vi.fn<FetchRobots>().mockResolvedValue(response({ body: '' }));
      const checker = checkerWith(fetchRobots);

      await expect(checker.check(url)).resolves.toEqual({ allowed: false, reason: 'RESTRICTED_SITE' });
      expect(fetchRobots).not.toHaveBeenCalled();
    },
  );

  it.each(['http://127.0.0.1/', 'http://localhost/', 'ftp://example.com/x', 'not a url', 'https://example.com:8443/'])(
    'refuses %s as a URL that is not allowed',
    async (url) => {
      const fetchRobots = vi.fn<FetchRobots>();
      const checker = checkerWith(fetchRobots);

      await expect(checker.check(url)).resolves.toEqual({ allowed: false, reason: 'URL_NOT_ALLOWED' });
      expect(fetchRobots).not.toHaveBeenCalled();
    },
  );

  it('also refuses domains added through configuration', async () => {
    const fetchRobots = vi.fn<FetchRobots>();
    const checker = createRobotsChecker({ fetchRobots, url: { extraRestrictedDomains: ['blocked.example'] } });

    await expect(checker.check('https://jobs.blocked.example/1')).resolves.toEqual({
      allowed: false,
      reason: 'RESTRICTED_SITE',
    });
    expect(fetchRobots).not.toHaveBeenCalled();
  });
});

describe('robots checker: cache', () => {
  it('fetches robots.txt once per origin within the lifetime', async () => {
    const fetchRobots = vi.fn<FetchRobots>().mockResolvedValue(response());
    const checker = checkerWith(fetchRobots);

    await checker.check('https://example.com/a');
    await checker.check('https://example.com/b');
    await checker.check('https://example.com/private/c');

    expect(fetchRobots).toHaveBeenCalledTimes(1);
  });

  it('caches "no robots.txt" too', async () => {
    const fetchRobots = vi.fn<FetchRobots>().mockResolvedValue(response({ status: 404 }));
    const checker = checkerWith(fetchRobots);

    await checker.check('https://example.com/a');
    await checker.check('https://example.com/b');

    expect(fetchRobots).toHaveBeenCalledTimes(1);
  });

  it('keeps origins apart: scheme and host count', async () => {
    const fetchRobots = vi.fn<FetchRobots>().mockResolvedValue(response());
    const checker = checkerWith(fetchRobots);

    await checker.check('https://example.com/a');
    await checker.check('http://example.com/a');
    await checker.check('https://www.example.com/a');

    expect(fetchRobots).toHaveBeenCalledTimes(3);
  });

  it('fetches again once the lifetime has passed', async () => {
    let now = 1_000_000;
    const fetchRobots = vi.fn<FetchRobots>().mockResolvedValue(response());
    const checker = checkerWith(fetchRobots, { now: () => now, ttlMs: 60_000 });

    await checker.check('https://example.com/a');
    now += 59_000;
    await checker.check('https://example.com/a');
    now += 2_000;
    await checker.check('https://example.com/a');

    expect(fetchRobots).toHaveBeenCalledTimes(2);
  });

  it('never caches a failure, so the next check tries again', async () => {
    const fetchRobots = vi
      .fn<FetchRobots>()
      .mockResolvedValueOnce(response({ status: 503 }))
      .mockResolvedValueOnce(response());
    const checker = checkerWith(fetchRobots);

    await expect(checker.check('https://example.com/a')).resolves.toMatchObject({ allowed: false });
    await expect(checker.check('https://example.com/a')).resolves.toEqual({ allowed: true });
    expect(fetchRobots).toHaveBeenCalledTimes(2);
  });

  it('keeps at most the configured number of origins, dropping the oldest', async () => {
    const fetchRobots = vi.fn<FetchRobots>().mockResolvedValue(response());
    const checker = checkerWith(fetchRobots, { maxOrigins: 2 });

    await checker.check('https://one.example/a');
    await checker.check('https://two.example/a');
    await checker.check('https://three.example/a'); // evicts one.example
    await checker.check('https://two.example/a'); // still cached
    await checker.check('https://one.example/a'); // fetched again

    expect(fetchRobots).toHaveBeenCalledTimes(4);
  });
});

describe('robots checker: against a real local server (no external site)', () => {
  const servers: FixtureServer[] = [];
  afterEach(async () => {
    await Promise.all(servers.splice(0).map((server) => server.close()));
  });

  async function start(handler: FixtureHandler): Promise<FixtureServer> {
    const server = await startFixtureServer(handler);
    servers.push(server);
    return server;
  }

  function checkerFor(port: number, resolveHost: ResolveHost) {
    return createRobotsChecker({
      url: { allowedPorts: new Set([String(port)]) },
      fetch: { dns: { resolveHost, isAddressAllowed: (address) => address === '127.0.0.1' }, timeoutMs: 2000 },
    });
  }

  it('reads robots.txt over HTTP, and only robots.txt: the job page itself is never requested', async () => {
    const server = await start((req, res) => {
      res.writeHead(200, { 'content-type': req.url === '/robots.txt' ? 'text/plain' : 'text/html' });
      res.end(req.url === '/robots.txt' ? 'User-agent: *\nDisallow: /private' : '<html>job</html>');
    });
    const checker = checkerFor(server.port, () => Promise.resolve(['127.0.0.1']));

    await expect(checker.check(`http://fixture.test:${server.port}/careers/1`)).resolves.toEqual({ allowed: true });
    await expect(checker.check(`http://fixture.test:${server.port}/private/1`)).resolves.toMatchObject({
      allowed: false,
      reason: 'DISALLOWED_BY_ROBOTS',
    });
    expect(server.hits.map((hit) => hit.url)).toEqual(['/robots.txt']); // one fetch, then cached
  });

  it('fetches nothing when the URL is LinkedIn, even if its name points at a live server', async () => {
    const server = await start((_req, res) => {
      res.writeHead(200, { 'content-type': 'text/plain' }).end('User-agent: *\nDisallow:');
    });
    const resolveHost = vi.fn<ResolveHost>().mockResolvedValue(['127.0.0.1']);
    const checker = checkerFor(server.port, resolveHost);

    await expect(checker.check(`https://www.linkedin.com:${server.port}/jobs/view/1/`)).resolves.toEqual({
      allowed: false,
      reason: 'RESTRICTED_SITE',
    });
    expect(resolveHost).not.toHaveBeenCalled();
    expect(server.hits).toHaveLength(0);
  });

  it('refuses when a redirect on robots.txt leads somewhere restricted, and requests nothing there', async () => {
    const target = await start(() => {
      throw new Error('must never be reached');
    });
    const server = await start((_req, res) => {
      res.writeHead(302, { location: `http://127.0.0.1:${target.port}/robots.txt` }).end();
    });
    const checker = createRobotsChecker({
      url: { allowedPorts: new Set([String(server.port), String(target.port)]) },
      fetch: {
        dns: {
          resolveHost: () => Promise.resolve(['127.0.0.1']),
          isAddressAllowed: (address) => address === '127.0.0.1',
        },
        timeoutMs: 2000,
      },
    });

    await expect(checker.check(`http://fixture.test:${server.port}/a`)).resolves.toEqual({
      allowed: false,
      reason: 'UNVERIFIABLE',
    });
    expect(target.hits).toHaveLength(0);
  });
});
