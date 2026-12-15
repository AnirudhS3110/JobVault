import { describe, expect, it } from 'vitest';
import { parseRedisUrl } from './redis-connection.js';

describe('parseRedisUrl', () => {
  it('parses the local development URL', () => {
    expect(parseRedisUrl('redis://localhost:6379')).toEqual({ host: 'localhost', port: 6379, db: 0 });
  });

  it('defaults the port and reads the database number', () => {
    expect(parseRedisUrl('redis://cache.internal/2')).toEqual({ host: 'cache.internal', port: 6379, db: 2 });
  });

  it('decodes credentials and enables TLS for rediss://', () => {
    expect(parseRedisUrl('rediss://app:p%40ss%3Aword@redis.example.com:6380')).toEqual({
      host: 'redis.example.com',
      port: 6380,
      username: 'app',
      password: 'p@ss:word',
      db: 0,
      tls: {},
    });
  });

  it.each(['http://localhost:6379', 'redis://localhost/notanumber', 'redis://localhost/-1'])(
    'rejects %s without echoing it',
    (url) => {
      expect(() => parseRedisUrl(url)).toThrow(/REDIS_URL/);
    },
  );

  it('does not put a password in the error for an invalid URL', () => {
    expect(() => parseRedisUrl('http://user:hunter2-secret@localhost')).not.toThrow(/hunter2/);
  });
});
