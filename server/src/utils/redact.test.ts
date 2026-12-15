import { describe, expect, it } from 'vitest';
import { redactSecrets } from './redact.js';

describe('redactSecrets', () => {
  it('replaces every occurrence of a known secret', () => {
    expect(redactSecrets('key=abc12345678 again abc12345678', ['abc12345678'])).toBe('key=[REDACTED] again [REDACTED]');
  });

  it('masks the password in a URL even when it is not a known secret', () => {
    expect(redactSecrets('connect redis://default:s3cret-pass@redis.example.com:6379 failed')).toBe(
      'connect redis://default:[REDACTED]@redis.example.com:6379 failed',
    );
    expect(redactSecrets('mongodb+srv://user:p%40ss@cluster.example.net/db')).toBe('mongodb+srv://user:[REDACTED]@cluster.example.net/db');
  });

  it('leaves ordinary text and credential-free URLs alone, and ignores empty or short secrets', () => {
    expect(redactSecrets('redis://localhost:6379 ok', ['', undefined, 'short'])).toBe('redis://localhost:6379 ok');
  });
});
