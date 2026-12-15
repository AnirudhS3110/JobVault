import { existsSync } from 'node:fs';
import { chromium } from 'playwright';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { startFixtureServer, type FixtureServer } from '../../test/fixture-server.js';
import type { ExtractionErrorCode } from './extraction.model.js';
import { PageFetchError } from './extraction.processor.js';
import { CRAWLER_USER_AGENT } from './guarded-http.js';
import { createPlaywrightFetcher, type ClosablePageFetcher } from './page-fetcher.js';
import { checkUrl } from './url-guard.js';

// Real Chromium against a local fixture server; no external site is contacted. Needs
// `npx playwright install chromium`. The fixture lives on loopback, which production policy
// refuses, so these tests widen only the address policy and the port list.
const available = existsSync(chromium.executablePath());
const HOST = 'jobs.fixture.test';

const posting = JSON.stringify({
  '@context': 'https://schema.org',
  '@type': 'JobPosting',
  title: 'Backend Engineer',
  hiringOrganization: { name: 'Acme Corp' },
});

describe.skipIf(!available)('Playwright page fetcher against a local fixture', () => {
  let fixture: FixtureServer;
  let fetcher: ClosablePageFetcher;
  let authorized: string[];

  const base = (): string => `http://${HOST}:${fixture.port}`;
  const authorize = (url: string): Promise<ExtractionErrorCode | null> => {
    authorized.push(url);
    const check = checkUrl(url, { allowedPorts: new Set([String(fixture.port)]) });
    if (check.ok) {
      return Promise.resolve(null);
    }
    return Promise.resolve(check.reason === 'SITE_RESTRICTED' ? 'SITE_RESTRICTED' : 'URL_BLOCKED');
  };
  const failureOf = (url: string): Promise<unknown> =>
    fetcher.fetch(url, authorize).then(
      () => null,
      (error: unknown) => error,
    );

  beforeAll(async () => {
    authorized = [];
    fixture = await startFixtureServer((req, res) => {
      const path = (req.url ?? '').split('?')[0];
      const html = (body: string, status = 200): void => {
        res.writeHead(status, { 'content-type': 'text/html; charset=utf-8' });
        res.end(`<!doctype html><html><head><title>T</title></head><body>${body}</body></html>`);
      };
      const redirect = (to: string): void => {
        res.writeHead(302, { location: to });
        res.end();
      };
      switch (path) {
        case '/job':
          return html(`<script type="application/ld+json">${posting}</script><h1>Backend Engineer</h1>`);
        case '/spa':
          return html('<div id="app"></div><script>document.getElementById("app").innerHTML="<h1>Rendered by script</h1>"</script>');
        case '/redirect':
          return redirect('/job');
        case '/to-linkedin':
          return redirect('https://www.linkedin.com/jobs/view/1');
        case '/to-metadata':
          return redirect('http://169.254.169.254/latest/meta-data/');
        case '/to-loopback':
          return redirect('http://127.0.0.1/');
        case '/loop':
          return redirect('/loop');
        case '/pdf':
          res.writeHead(200, { 'content-type': 'application/pdf' });
          return void res.end('%PDF-1.4');
        case '/download':
          res.writeHead(200, { 'content-type': 'text/html', 'content-disposition': 'attachment; filename=x.html' });
          return void res.end('<html></html>');
        case '/forbidden':
          return html('<p>Forbidden</p>', 403);
        case '/slow':
          return void setTimeout(() => html('<h1>late</h1>'), 4000);
        case '/subresources':
          return html(
            '<h1>Has extras</h1><img src="/image.png"><script src="http://www.linkedin.com/x.js"></script>' +
              '<iframe src="http://127.0.0.1/inner"></iframe><link rel="stylesheet" href="http://169.254.169.254/c.css">',
          );
        default:
          res.writeHead(404);
          return void res.end();
      }
    });
    fetcher = createPlaywrightFetcher({
      navigationTimeoutMs: 2000,
      taskTimeoutMs: 15_000,
      maxRedirects: 3,
      proxy: {
        allowedPorts: new Set([String(fixture.port)]),
        dns: {
          resolveHost: () => Promise.resolve(['127.0.0.1']),
          isAddressAllowed: (address) => address === '127.0.0.1',
        },
      },
    });
  });
  afterAll(async () => {
    await fetcher.close();
    await fixture.close();
  });

  it('returns the HTML, final URL and status of a page, identifying itself honestly', async () => {
    const page = await fetcher.fetch(`${base()}/job`, authorize);

    expect(page).toMatchObject({ finalUrl: `${base()}/job`, status: 200 });
    expect(page.html).toContain('application/ld+json');
    expect(fixture.hits.find((hit) => hit.url === '/job')?.userAgent).toBe(CRAWLER_USER_AGENT);
  });

  it('waits for script-rendered content', async () => {
    expect((await fetcher.fetch(`${base()}/spa`, authorize)).html).toContain('Rendered by script');
  });

  it('follows a redirect and authorizes every hop before it is requested', async () => {
    authorized.length = 0;

    const page = await fetcher.fetch(`${base()}/redirect`, authorize);

    expect(page.finalUrl).toBe(`${base()}/job`);
    expect(authorized).toEqual([`${base()}/redirect`, `${base()}/job`]);
  });

  it.each([
    ['LinkedIn', '/to-linkedin', 'SITE_RESTRICTED'],
    ['the metadata address', '/to-metadata', 'URL_BLOCKED'],
    ['a loopback address', '/to-loopback', 'URL_BLOCKED'],
  ])('refuses a redirect to %s and fails with the right code', async (_label, path, code) => {
    const error = await failureOf(`${base()}${path}`);

    expect(error).toBeInstanceOf(PageFetchError);
    expect((error as PageFetchError).code).toBe(code);
  });

  it('gives up on a redirect loop', async () => {
    const error = await failureOf(`${base()}/loop`);

    expect(error).toBeInstanceOf(PageFetchError);
    expect((error as PageFetchError).code).toBe('NAVIGATION_FAILED');
  });

  it.each([
    ['a PDF', '/pdf'],
    ['a download', '/download'],
  ])('fails %s as UNSUPPORTED_CONTENT', async (_label, path) => {
    const error = await failureOf(`${base()}${path}`);

    expect((error as PageFetchError).code).toBe('UNSUPPORTED_CONTENT');
  });

  it('reports a slow page as PAGE_TIMEOUT', async () => {
    expect(((await failureOf(`${base()}/slow`)) as PageFetchError).code).toBe('PAGE_TIMEOUT');
  });

  it('returns the status of an error page so the caller can classify it', async () => {
    expect(await fetcher.fetch(`${base()}/forbidden`, authorize)).toMatchObject({ status: 403 });
  });

  it('never loads images, never reaches restricted or internal hosts from inside a page', async () => {
    fixture.hits.length = 0;

    const page = await fetcher.fetch(`${base()}/subresources`, authorize);

    expect(page.html).toContain('Has extras');
    expect(fixture.hits.map((hit) => hit.url)).toEqual(['/subresources']);
  });

  it('keeps working across many fetches in a row', async () => {
    for (let i = 0; i < 5; i += 1) {
      expect((await fetcher.fetch(`${base()}/job`, authorize)).status).toBe(200);
    }
  });
});

describe.skipIf(available)('Playwright page fetcher (skipped)', () => {
  it.skip('Chromium is not installed; run "npx playwright install chromium"', () => undefined);
});
