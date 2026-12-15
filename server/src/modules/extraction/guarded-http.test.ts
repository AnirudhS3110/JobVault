import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  startFixtureServer,
  startTlsFixtureServer,
  type FixtureHandler,
  type FixtureServer,
} from '../../test/fixture-server.js';
import type { ResolveHost } from './guarded-dns.js';
import { guardedGet, type GuardedGetOptions } from './guarded-http.js';

const servers: FixtureServer[] = [];

async function start(handler: FixtureHandler): Promise<FixtureServer> {
  const server = await startFixtureServer(handler);
  servers.push(server);
  return server;
}

async function startTls(handler: FixtureHandler): Promise<FixtureServer> {
  const server = await startTlsFixtureServer(handler, 'fixture.test');
  servers.push(server);
  return server;
}

afterEach(async () => {
  await Promise.all(servers.splice(0).map((server) => server.close()));
});

/**
 * Options that let the production code reach a local fixture: `fixture.test` resolves to
 * 127.0.0.1, which only this test policy allows, and the fixture ports are permitted.
 */
function fixtureOptions(
  ports: number[],
  overrides: Partial<GuardedGetOptions> = {},
): GuardedGetOptions & { resolveHost: ReturnType<typeof vi.fn<ResolveHost>> } {
  const resolveHost = vi.fn<ResolveHost>((hostname) => {
    if (hostname === 'fixture.test') return Promise.resolve(['127.0.0.1']);
    if (hostname === 'private.test') return Promise.resolve(['10.0.0.5']);
    return Promise.reject(Object.assign(new Error(`getaddrinfo ENOTFOUND ${hostname}`), { code: 'ENOTFOUND' }));
  });
  return {
    url: { allowedPorts: new Set(ports.map(String)) },
    dns: { resolveHost, isAddressAllowed: (address) => address === '127.0.0.1' },
    timeoutMs: 2000,
    ...overrides,
    resolveHost,
  };
}

const text = (body: string, contentType = 'text/plain; charset=utf-8'): FixtureHandler => (_req, res) => {
  res.writeHead(200, { 'content-type': contentType });
  res.end(body);
};

describe('guardedGet: a normal fetch', () => {
  it('returns status, content type, body and final URL, and identifies the crawler honestly', async () => {
    const server = await start(text('User-agent: *\nDisallow:'));
    const options = fixtureOptions([server.port]);

    const response = await guardedGet(`http://fixture.test:${server.port}/robots.txt`, options);

    expect(response).toMatchObject({
      status: 200,
      contentType: 'text/plain; charset=utf-8',
      body: 'User-agent: *\nDisallow:',
      finalUrl: `http://fixture.test:${server.port}/robots.txt`,
    });
    expect(server.hits).toEqual([{ method: 'GET', url: '/robots.txt', userAgent: 'JobVaultBot/1.0' }]);
  });

  it('returns error statuses as responses instead of throwing', async () => {
    const server = await start((_req, res) => {
      res.writeHead(404).end('nope');
    });

    const response = await guardedGet(`http://fixture.test:${server.port}/robots.txt`, fixtureOptions([server.port]));

    expect(response.status).toBe(404);
  });
});

describe('guardedGet: the strict production policy', () => {
  it('refuses a literal loopback address and never contacts it', async () => {
    const server = await start(text('secret'));
    const options = fixtureOptions([server.port]);

    await expect(guardedGet(`http://127.0.0.1:${server.port}/`, options)).rejects.toMatchObject({
      kind: 'URL_NOT_ALLOWED',
    });
    expect(server.hits).toHaveLength(0);
  });

  it('refuses a host name that resolves to loopback when the default address policy applies', async () => {
    const server = await start(text('secret'));
    const options = fixtureOptions([server.port]);
    // Only the address policy is back to the production default; the fixture still maps the name.
    const strict: GuardedGetOptions = { ...options, dns: { resolveHost: options.resolveHost } };

    await expect(guardedGet(`http://fixture.test:${server.port}/`, strict)).rejects.toMatchObject({
      kind: 'ADDRESS_NOT_ALLOWED',
    });
    expect(server.hits).toHaveLength(0);
  });

  it('refuses ports other than 80 and 443 by default', async () => {
    const server = await start(text('x'));

    await expect(
      guardedGet(`http://fixture.test:${server.port}/`, { dns: fixtureOptions([]).dns }),
    ).rejects.toMatchObject({ kind: 'URL_NOT_ALLOWED' });
    expect(server.hits).toHaveLength(0);
  });

  it('refuses LinkedIn without resolving or contacting anything', async () => {
    const server = await start(text('x'));
    const options = fixtureOptions([server.port]);

    await expect(guardedGet('https://www.linkedin.com/robots.txt', options)).rejects.toMatchObject({
      kind: 'RESTRICTED_SITE',
    });
    expect(options.resolveHost).not.toHaveBeenCalled();
    expect(server.hits).toHaveLength(0);
  });
});

describe('guardedGet: DNS is resolved once and the answer is validated', () => {
  it('connects only to the address it validated, once per request', async () => {
    const server = await start(text('ok'));
    const options = fixtureOptions([server.port]);

    await guardedGet(`http://fixture.test:${server.port}/robots.txt`, options);

    expect(options.resolveHost).toHaveBeenCalledTimes(1);
  });

  it('stops a host that answers publicly once and privately afterwards (DNS rebinding)', async () => {
    const server = await start(text('ok'));
    const resolveHost = vi
      .fn<ResolveHost>()
      .mockResolvedValueOnce(['127.0.0.1'])
      .mockResolvedValue(['10.0.0.5']);
    const options: GuardedGetOptions = {
      ...fixtureOptions([server.port]),
      dns: { resolveHost, isAddressAllowed: (address) => address === '127.0.0.1' },
    };
    const url = `http://fixture.test:${server.port}/robots.txt`;

    await expect(guardedGet(url, options)).resolves.toMatchObject({ status: 200 });
    await expect(guardedGet(url, options)).rejects.toMatchObject({ kind: 'ADDRESS_NOT_ALLOWED' });
    expect(server.hits).toHaveLength(1);
  });
});

describe('guardedGet: redirects are followed and every hop is validated', () => {
  it('follows a redirect, including a relative Location', async () => {
    const server = await start((req, res) => {
      if (req.url === '/a') {
        res.writeHead(302, { location: '/b' }).end();
      } else {
        res.writeHead(200, { 'content-type': 'text/plain' }).end('final');
      }
    });

    const response = await guardedGet(`http://fixture.test:${server.port}/a`, fixtureOptions([server.port]));

    expect(response.body).toBe('final');
    expect(response.finalUrl).toBe(`http://fixture.test:${server.port}/b`);
    expect(server.hits.map((hit) => hit.url)).toEqual(['/a', '/b']);
  });

  it('refuses a redirect to LinkedIn before resolving or contacting it', async () => {
    const server = await start((_req, res) => {
      res.writeHead(302, { location: 'https://www.linkedin.com/jobs/view/1/' }).end();
    });
    const options = fixtureOptions([server.port]);

    await expect(guardedGet(`http://fixture.test:${server.port}/a`, options)).rejects.toMatchObject({
      kind: 'RESTRICTED_SITE',
    });
    expect(options.resolveHost).toHaveBeenCalledTimes(1); // only fixture.test, never linkedin
    expect(server.hits).toHaveLength(1);
  });

  it('refuses a redirect to a literal loopback address and never requests it', async () => {
    const target = await start(text('internal secret'));
    const server = await start((_req, res) => {
      res.writeHead(302, { location: `http://127.0.0.1:${target.port}/secret` }).end();
    });

    await expect(
      guardedGet(`http://fixture.test:${server.port}/a`, fixtureOptions([server.port, target.port])),
    ).rejects.toMatchObject({ kind: 'URL_NOT_ALLOWED' });
    expect(target.hits).toHaveLength(0);
  });

  it('refuses a redirect to a host name that resolves to a private address', async () => {
    const server = await start((_req, res) => {
      res.writeHead(302, { location: `http://private.test:${server.port}/` }).end();
    });

    await expect(
      guardedGet(`http://fixture.test:${server.port}/a`, fixtureOptions([server.port])),
    ).rejects.toMatchObject({ kind: 'ADDRESS_NOT_ALLOWED' });
    expect(server.hits).toHaveLength(1);
  });

  it('gives up on a redirect loop after the allowed number of hops', async () => {
    const server = await start((_req, res) => {
      res.writeHead(302, { location: '/again' }).end();
    });

    await expect(
      guardedGet(`http://fixture.test:${server.port}/a`, fixtureOptions([server.port], { maxRedirects: 3 })),
    ).rejects.toMatchObject({ kind: 'TOO_MANY_REDIRECTS' });
    expect(server.hits).toHaveLength(4); // the first request plus three redirects
  });

  it('returns a redirect status that has no Location as an ordinary response', async () => {
    const server = await start((_req, res) => {
      res.writeHead(302).end();
    });

    const response = await guardedGet(`http://fixture.test:${server.port}/a`, fixtureOptions([server.port]));

    expect(response.status).toBe(302);
  });
});

describe('guardedGet: limits', () => {
  it('rejects a body that grows past the size cap while streaming', async () => {
    const server = await start((_req, res) => {
      res.writeHead(200, { 'content-type': 'text/plain' });
      res.write('x'.repeat(600));
      res.write('x'.repeat(600));
    });

    await expect(
      guardedGet(`http://fixture.test:${server.port}/`, fixtureOptions([server.port], { maxBytes: 1000 })),
    ).rejects.toMatchObject({ kind: 'TOO_LARGE' });
  });

  it('rejects a declared Content-Length above the cap without reading the body', async () => {
    const server = await start((_req, res) => {
      res.writeHead(200, { 'content-type': 'text/plain', 'content-length': '5000' });
      res.write('x');
    });

    await expect(
      guardedGet(`http://fixture.test:${server.port}/`, fixtureOptions([server.port], { maxBytes: 1000 })),
    ).rejects.toMatchObject({ kind: 'TOO_LARGE' });
  });

  it('times out when the server never answers', async () => {
    const server = await start(() => {
      // never respond
    });

    await expect(
      guardedGet(`http://fixture.test:${server.port}/`, fixtureOptions([server.port], { timeoutMs: 200 })),
    ).rejects.toMatchObject({ kind: 'TIMEOUT' });
  });

  it('times out when the server sends headers and then stalls', async () => {
    const server = await start((_req, res) => {
      res.writeHead(200, { 'content-type': 'text/plain' });
      res.write('partial');
    });

    await expect(
      guardedGet(`http://fixture.test:${server.port}/`, fixtureOptions([server.port], { timeoutMs: 300 })),
    ).rejects.toMatchObject({ kind: 'TIMEOUT' });
  });

  it('refuses a compressed response, because it asked for none', async () => {
    const server = await start((_req, res) => {
      res.writeHead(200, { 'content-type': 'text/plain', 'content-encoding': 'gzip' });
      res.end('not really gzip');
    });

    await expect(
      guardedGet(`http://fixture.test:${server.port}/`, fixtureOptions([server.port])),
    ).rejects.toMatchObject({ kind: 'UNSUPPORTED_ENCODING' });
  });

  it('reports a connection that cannot be made as a network error', async () => {
    const server = await start(text('x'));
    const options = fixtureOptions([server.port]);
    await server.close();

    await expect(guardedGet(`http://fixture.test:${server.port}/`, options)).rejects.toMatchObject({
      kind: 'NETWORK_ERROR',
    });
  });

  it('does not put the URL or address in a network error message', async () => {
    const server = await start(text('x'));
    const options = fixtureOptions([server.port]);
    await server.close();

    const error = await guardedGet(`http://fixture.test:${server.port}/secret-path`, options).catch(
      (err: unknown) => err,
    );

    expect((error as Error).message).not.toContain('secret-path');
    expect((error as Error).message).not.toContain('127.0.0.1');
  });
});

describe('guardedGet: HTTPS behaves like HTTP', () => {
  it('fetches over TLS when the fixture certificate is trusted', async () => {
    const server = await startTls(text('secure ok'));
    const options = fixtureOptions([server.port], { ca: server.ca ?? undefined });

    const response = await guardedGet(`https://fixture.test:${server.port}/robots.txt`, options);

    expect(response).toMatchObject({ status: 200, body: 'secure ok' });
    expect(options.resolveHost).toHaveBeenCalledTimes(1);
  });

  it('keeps certificate verification on: an untrusted certificate is a network error', async () => {
    const server = await startTls(text('secure ok'));

    await expect(
      guardedGet(`https://fixture.test:${server.port}/robots.txt`, fixtureOptions([server.port])),
    ).rejects.toMatchObject({ kind: 'NETWORK_ERROR' });
  });

  it('applies the same address policy to HTTPS', async () => {
    const server = await startTls(text('secure ok'));
    const options = fixtureOptions([server.port], { ca: server.ca ?? undefined });
    const strict: GuardedGetOptions = { ...options, dns: { resolveHost: options.resolveHost } };

    await expect(
      guardedGet(`https://fixture.test:${server.port}/robots.txt`, strict),
    ).rejects.toMatchObject({ kind: 'ADDRESS_NOT_ALLOWED' });
    expect(server.hits).toHaveLength(0);
  });

  it('follows a redirect from HTTP to HTTPS, validating the new hop', async () => {
    const secure = await startTls(text('on https'));
    const plain = await start((_req, res) => {
      res.writeHead(301, { location: `https://fixture.test:${secure.port}/robots.txt` }).end();
    });

    const response = await guardedGet(
      `http://fixture.test:${plain.port}/robots.txt`,
      fixtureOptions([plain.port, secure.port], { ca: secure.ca ?? undefined }),
    );

    expect(response.body).toBe('on https');
    expect(response.finalUrl).toBe(`https://fixture.test:${secure.port}/robots.txt`);
  });
});
