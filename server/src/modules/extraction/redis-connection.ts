import { Redis, type RedisOptions } from 'ioredis';

/**
 * Turns a `redis://` or `rediss://` URL into ioredis options. The URL may hold a password, so it
 * is parsed here and never logged; errors never include the value.
 */
export function parseRedisUrl(redisUrl: string): RedisOptions & { host: string; port: number } {
  const url = new URL(redisUrl);
  if (url.protocol !== 'redis:' && url.protocol !== 'rediss:') {
    throw new Error('REDIS_URL must be a redis:// or rediss:// URL');
  }
  const database = url.pathname.length > 1 ? Number(url.pathname.slice(1)) : 0;
  if (!Number.isInteger(database) || database < 0) {
    throw new Error('REDIS_URL has an invalid database number');
  }

  return {
    host: url.hostname,
    port: url.port ? Number(url.port) : 6379,
    ...(url.username && { username: decodeURIComponent(url.username) }),
    ...(url.password && { password: decodeURIComponent(url.password) }),
    db: database,
    ...(url.protocol === 'rediss:' && { tls: {} }),
  };
}

/**
 * BullMQ (native ESM) needs an already-built client. Connection errors are reported through the
 * calls that fail, not as unhandled events, so a listener is attached here.
 */
export function createRedisClient(redisUrl: string, overrides: RedisOptions = {}): Redis {
  const client = new Redis({ ...parseRedisUrl(redisUrl), ...overrides });
  client.on('error', () => undefined);
  return client;
}
