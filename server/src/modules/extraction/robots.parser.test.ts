import { describe, expect, it } from 'vitest';
import { isPathAllowed, parseRobots, RobotsParseError } from './robots.parser.js';

const TOKEN = 'jobvaultbot';

function allowed(robots: string, path: string): boolean {
  return isPathAllowed(parseRobots(robots), TOKEN, path);
}

describe('robots.txt: basics', () => {
  it('allows everything when the file is empty or has no rules', () => {
    expect(allowed('', '/anything')).toBe(true);
    expect(allowed('# only a comment\n', '/anything')).toBe(true);
    expect(allowed('Sitemap: https://example.com/sitemap.xml', '/anything')).toBe(true);
  });

  it('blocks everything for "Disallow: /"', () => {
    const robots = 'User-agent: *\nDisallow: /';

    expect(allowed(robots, '/')).toBe(false);
    expect(allowed(robots, '/careers/1')).toBe(false);
  });

  it('allows everything for an empty Disallow', () => {
    expect(allowed('User-agent: *\nDisallow:', '/careers/1')).toBe(true);
  });

  it('treats paths as prefixes and case-sensitively', () => {
    const robots = 'User-agent: *\nDisallow: /fish';

    expect(allowed(robots, '/fish')).toBe(false);
    expect(allowed(robots, '/fish.html')).toBe(false);
    expect(allowed(robots, '/fish/salmon.html')).toBe(false);
    expect(allowed(robots, '/fishheads/yummy.html')).toBe(false);
    expect(allowed(robots, '/Fish.asp')).toBe(true);
    expect(allowed(robots, '/catfish')).toBe(true);
  });

  it('includes the query string in matching', () => {
    const robots = 'User-agent: *\nDisallow: /search?q=';

    expect(allowed(robots, '/search?q=cats')).toBe(false);
    expect(allowed(robots, '/search')).toBe(true);
  });

  it('accepts CRLF and CR line endings, a BOM, comments and odd spacing', () => {
    const robots = '﻿USER-AGENT:   *   # everyone\r\nDISALLOW :/private # secret\rAllow: /private/open\r\n';

    expect(allowed(robots, '/private/x')).toBe(false);
    expect(allowed(robots, '/private/open')).toBe(true);
    expect(allowed(robots, '/public')).toBe(true);
  });

  it('ignores rules that appear before any User-agent line and unknown fields', () => {
    const robots = 'Disallow: /\nCrawl-delay: 10\nUser-agent: *\nFoo: bar\nDisallow: /x';

    expect(allowed(robots, '/y')).toBe(true);
    expect(allowed(robots, '/x')).toBe(false);
  });

  it('ignores a rule that is not a path (does not start with / or *)', () => {
    expect(allowed('User-agent: *\nDisallow: private', '/private')).toBe(true);
  });
});

describe('robots.txt: choosing the group', () => {
  it('uses the group that names our crawler instead of the * group', () => {
    const robots = ['User-agent: *', 'Disallow: /', '', 'User-agent: JobVaultBot', 'Allow: /'].join('\n');

    expect(allowed(robots, '/careers/1')).toBe(true);
  });

  it('does not fall back to * once our own group exists', () => {
    const robots = ['User-agent: *', 'Disallow: /', '', 'User-agent: jobvaultbot', 'Disallow: /private'].join('\n');

    expect(allowed(robots, '/careers/1')).toBe(true);
    expect(allowed(robots, '/private/x')).toBe(false);
  });

  it('matches the product token case-insensitively, with or without a version', () => {
    expect(allowed('User-agent: JOBVAULTBOT\nDisallow: /x', '/x')).toBe(false);
    expect(allowed('User-agent: JobVaultBot/1.0\nDisallow: /x', '/x')).toBe(false);
  });

  it('does not match other crawlers or longer names', () => {
    expect(allowed('User-agent: Googlebot\nDisallow: /', '/x')).toBe(true);
    expect(allowed('User-agent: JobVaultBotExtra\nDisallow: /', '/x')).toBe(true);
  });

  it('shares one group between consecutive User-agent lines', () => {
    const robots = 'User-agent: googlebot\nUser-agent: jobvaultbot\nDisallow: /x';

    expect(allowed(robots, '/x')).toBe(false);
  });

  it('merges separate groups for the same crawler', () => {
    const robots = 'User-agent: jobvaultbot\nDisallow: /a\n\nUser-agent: other\nDisallow: /b\n\nUser-agent: jobvaultbot\nDisallow: /c';

    expect(allowed(robots, '/a')).toBe(false);
    expect(allowed(robots, '/c')).toBe(false);
    expect(allowed(robots, '/b')).toBe(true);
  });
});

describe('robots.txt: which rule wins', () => {
  it('prefers the longest matching rule', () => {
    const robots = 'User-agent: *\nDisallow: /folder/\nAllow: /folder/page';

    expect(allowed(robots, '/folder/page')).toBe(true);
    expect(allowed(robots, '/folder/page.html')).toBe(true);
    expect(allowed(robots, '/folder/other')).toBe(false);
  });

  it('does not depend on the order of the rules', () => {
    const robots = 'User-agent: *\nAllow: /folder/page\nDisallow: /folder/';

    expect(allowed(robots, '/folder/page')).toBe(true);
    expect(allowed(robots, '/folder/other')).toBe(false);
  });

  it('lets Allow win a tie in length', () => {
    expect(allowed('User-agent: *\nDisallow: /p\nAllow: /p', '/p')).toBe(true);
    expect(allowed('User-agent: *\nAllow: /p\nDisallow: /p', '/p')).toBe(true);
  });
});

describe('robots.txt: wildcards', () => {
  it('supports * anywhere', () => {
    const robots = 'User-agent: *\nDisallow: /private*/\nDisallow: /*/drafts';

    expect(allowed(robots, '/privatefoo/')).toBe(false);
    expect(allowed(robots, '/private/')).toBe(false);
    expect(allowed(robots, '/a/drafts/1')).toBe(false);
    expect(allowed(robots, '/public/')).toBe(true);
  });

  it('supports $ as an end anchor', () => {
    const robots = 'User-agent: *\nDisallow: /*.pdf$';

    expect(allowed(robots, '/a/b.pdf')).toBe(false);
    expect(allowed(robots, '/a/b.pdf?download=1')).toBe(true);
    expect(allowed(robots, '/a/b.pdfx')).toBe(true);
  });

  it('can block every URL that has a query', () => {
    expect(allowed('User-agent: *\nDisallow: /*?', '/jobs?id=1')).toBe(false);
    expect(allowed('User-agent: *\nDisallow: /*?', '/jobs')).toBe(true);
  });

  it('takes the specific rule over a wildcard of the same text length only by length', () => {
    const robots = 'User-agent: *\nDisallow: /a*\nAllow: /ab';

    expect(allowed(robots, '/abc')).toBe(true); // "/ab" is 3 long, "/a*" is 3: tie, Allow wins
    expect(allowed(robots, '/ax')).toBe(false);
  });
});

describe('robots.txt: percent-encoding', () => {
  it('treats an encoded unreserved character as the character itself', () => {
    expect(allowed('User-agent: *\nDisallow: /%7Efoo', '/~foo')).toBe(false);
    expect(allowed('User-agent: *\nDisallow: /~foo', '/%7efoo')).toBe(false);
  });

  it('matches non-ASCII rules against their UTF-8 percent-encoded form', () => {
    expect(allowed('User-agent: *\nDisallow: /café', '/caf%C3%A9')).toBe(false);
    expect(allowed('User-agent: *\nDisallow: /caf%c3%a9', '/caf%C3%A9')).toBe(false);
  });

  it('does not treat an encoded slash as a slash', () => {
    expect(allowed('User-agent: *\nDisallow: /a/b', '/a%2Fb')).toBe(true);
  });
});

describe('robots.txt: hostile input', () => {
  it('matches a pathological wildcard pattern quickly (no catastrophic backtracking)', () => {
    const robots = `User-agent: *\nDisallow: /${'*a'.repeat(12)}*b`;
    const path = `/${'a'.repeat(2000)}`;

    const started = Date.now();
    expect(allowed(robots, path)).toBe(true);
    expect(Date.now() - started).toBeLessThan(500);
  });

  it('refuses a file with too many rules instead of guessing', () => {
    const robots = `User-agent: *\n${'Disallow: /x\n'.repeat(5001)}`;

    expect(() => parseRobots(robots)).toThrow(RobotsParseError);
  });

  it('refuses a rule that is too long or has too many wildcards', () => {
    expect(() => parseRobots(`User-agent: *\nDisallow: /${'a'.repeat(3000)}`)).toThrow(RobotsParseError);
    expect(() => parseRobots(`User-agent: *\nDisallow: /${'*a'.repeat(20)}`)).toThrow(RobotsParseError);
  });
});
