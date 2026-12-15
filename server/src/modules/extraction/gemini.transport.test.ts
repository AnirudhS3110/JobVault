import { ApiError } from '@google/genai';
import { describe, expect, it } from 'vitest';
import { GeminiApiError } from './gemini.client.js';
import { toApiError } from './gemini.transport.js';

function apiError(status: number, body: unknown): ApiError {
  return new ApiError({ status, message: typeof body === 'string' ? body : JSON.stringify(body) });
}

describe('toApiError', () => {
  it('reads the retry delay from a 429 body', () => {
    const error = toApiError(
      apiError(429, { error: { code: 429, message: 'quota', details: [{ '@type': 'type.googleapis.com/google.rpc.RetryInfo', retryDelay: '7s' }] } }),
    );

    expect(error).toBeInstanceOf(GeminiApiError);
    expect(error.status).toBe(429);
    expect(error.options.retryAfterMs).toBe(7000);
    expect(error.options.projectWide).toBe(false);
  });

  it('flags per-project and per-day quotas as project-wide', () => {
    const error = toApiError(
      apiError(429, {
        error: { details: [{ violations: [{ quotaId: 'GenerateRequestsPerDayPerProjectPerModel', quotaMetric: 'x' }] }] },
      }),
    );

    expect(error.options.projectWide).toBe(true);
  });

  it('recognizes an invalid API key on a 400', () => {
    const error = toApiError(apiError(400, { error: { code: 400, message: 'API key not valid. Please pass a valid API key.' } }));

    expect(error.options.invalidKey).toBe(true);
  });

  it('does not treat other 400s as a key problem', () => {
    expect(toApiError(apiError(400, { error: { message: 'Invalid JSON payload' } })).options.invalidKey).toBe(false);
  });

  it('drops the original message, which could echo request details', () => {
    const error = toApiError(apiError(500, 'internal: key=SECRET-VALUE-123 request body ...'));

    expect(error.message).not.toContain('SECRET-VALUE-123');
    expect(error.status).toBe(500);
  });

  it('maps anything that is not an API error to a network-style failure', () => {
    const error = toApiError(new Error('ECONNRESET'));

    expect(error.status).toBe(0);
    expect(error.message).not.toContain('ECONNRESET');
  });
});
