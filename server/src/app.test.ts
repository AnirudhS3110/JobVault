import express from 'express';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from './app.js';
import { errorHandler } from './middlewares/error.middleware.js';
import { startTestDatabase, stopTestDatabase } from './test/database.js';
import { AppError } from './utils/app-error.js';

beforeAll(startTestDatabase);
afterAll(stopTestDatabase);

interface HealthBody {
  success: boolean;
  data: { status: string; uptime: unknown; timestamp: unknown };
}

interface ErrorBody {
  success: false;
  error: { code: string; message: string; details?: unknown };
}

describe('GET /api/health', () => {
  it('returns 200 with an ok status', async () => {
    const res = await request(createApp()).get('/api/health');
    const body = res.body as HealthBody;

    expect(res.status).toBe(200);
    expect(body.success).toBe(true);
    expect(body.data.status).toBe('ok');
    expect(typeof body.data.uptime).toBe('number');
    expect(typeof body.data.timestamp).toBe('string');
  });
});

describe('error handling', () => {
  it('returns a 404 envelope for unknown routes', async () => {
    const res = await request(createApp()).get('/api/unknown');

    expect(res.status).toBe(404);
    expect(res.body).toEqual({
      success: false,
      error: { code: 'NOT_FOUND', message: 'Route not found: GET /api/unknown' },
    });
  });

  it('returns 400 for malformed JSON bodies', async () => {
    const res = await request(createApp())
      .post('/api/health')
      .set('Content-Type', 'application/json')
      .send('{"broken":');

    expect(res.status).toBe(400);
    expect((res.body as ErrorBody).error.code).toBe('INVALID_JSON');
  });

  it('maps AppError to its status and code', async () => {
    const app = express();
    app.get('/boom', () => {
      throw new AppError(403, 'FORBIDDEN', 'Nope');
    });
    app.use(errorHandler);

    const res = await request(app).get('/boom');

    expect(res.status).toBe(403);
    expect((res.body as ErrorBody).error).toEqual({ code: 'FORBIDDEN', message: 'Nope' });
  });

  it('hides internal details for unexpected errors', async () => {
    const app = express();
    app.get('/boom', () => {
      throw new Error('secret database detail');
    });
    app.use(errorHandler);

    const res = await request(app).get('/boom');

    expect(res.status).toBe(500);
    expect((res.body as ErrorBody).error.code).toBe('INTERNAL_SERVER_ERROR');
    expect(JSON.stringify(res.body)).not.toContain('secret database detail');
  });
});
