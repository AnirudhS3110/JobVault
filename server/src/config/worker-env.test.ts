import { describe, expect, it } from 'vitest';
import { loadWorkerConfig } from './worker-env.js';

const base = { MONGODB_URI: 'mongodb://localhost/x', REDIS_URL: 'redis://localhost:6379' };

describe('loadWorkerConfig', () => {
  it('needs only the database and Redis: no Google, session or CORS variables', () => {
    const config = loadWorkerConfig(base);

    expect(config).toMatchObject({
      mongoUri: base.MONGODB_URI,
      redisUrl: base.REDIS_URL,
      concurrency: 2,
      navigationTimeoutMs: 20_000,
      taskTimeoutMs: 60_000,
      extraRestrictedDomains: [],
      gemini: null,
    });
  });

  it('requires MONGODB_URI and REDIS_URL, naming them without echoing any value', () => {
    expect(() => loadWorkerConfig({})).toThrow(/MONGODB_URI[\s\S]*REDIS_URL/);
    expect(() => loadWorkerConfig({ ...base, REDIS_URL: 'http://user:hunter2-secret@localhost' })).toThrow(/REDIS_URL/);
    try {
      loadWorkerConfig({ ...base, REDIS_URL: 'http://user:hunter2-secret@localhost' });
    } catch (error) {
      expect((error as Error).message).not.toContain('hunter2-secret');
    }
  });

  it('treats empty values as unset', () => {
    expect(loadWorkerConfig({ ...base, EXTRACTION_CONCURRENCY: '', EXTRACTION_BLOCKED_DOMAINS: '' }).concurrency).toBe(2);
  });

  it.each([['EXTRACTION_CONCURRENCY', '0'], ['EXTRACTION_CONCURRENCY', '9'], ['EXTRACTION_NAV_TIMEOUT_MS', '10'], ['EXTRACTION_TASK_TIMEOUT_MS', 'abc']])(
    'rejects %s=%s',
    (name, value) => {
      expect(() => loadWorkerConfig({ ...base, [name]: value })).toThrow(new RegExp(name));
    },
  );

  it('adds the configured blocked domains', () => {
    expect(loadWorkerConfig({ ...base, EXTRACTION_BLOCKED_DOMAINS: 'a.example, B.example' }).extraRestrictedDomains).toEqual([
      'a.example',
      'b.example',
    ]);
  });

  it('loads the Gemini settings: key and models in order, never printed', () => {
    const config = loadWorkerConfig({
      ...base,
      GEMINI_API_KEY: 'k-1234567890-real',
      GEMINI_MODEL_PRIMARY: 'primary',
      GEMINI_MODEL_FALLBACK: 'fallback',
    });

    expect(config.gemini).toEqual({ apiKey: 'k-1234567890-real', models: ['primary', 'fallback'] });
  });

  it('fails startup for a key without a primary model, or a placeholder key', () => {
    expect(() => loadWorkerConfig({ ...base, GEMINI_API_KEY: 'k-1234567890-real' })).toThrow(/GEMINI_MODEL_PRIMARY/);
    expect(() => loadWorkerConfig({ ...base, GEMINI_API_KEY: 'your-gemini-api-key', GEMINI_MODEL_PRIMARY: 'm' })).toThrow(/placeholder/);
  });
});
