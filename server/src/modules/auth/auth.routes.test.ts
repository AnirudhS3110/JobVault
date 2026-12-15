import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../../app.js';
import { startTestDatabase, stopTestDatabase } from '../../test/database.js';

interface ErrorBody {
  success: false;
  error: { code: string; message: string };
}

let app: ReturnType<typeof createApp>;

beforeAll(async () => {
  await startTestDatabase();
  app = createApp();
});
afterAll(stopTestDatabase);

describe('GET /api/auth/google', () => {
  it('redirects to Google with state, nonce and the expected OIDC parameters', async () => {
    const res = await request(app).get('/api/auth/google');

    expect(res.status).toBe(302);
    const location = new URL(res.headers.location as string);
    expect(location.origin + location.pathname).toBe('https://accounts.google.com/o/oauth2/v2/auth');
    expect(location.searchParams.get('response_type')).toBe('code');
    expect(location.searchParams.get('client_id')).toBe('test-client-id.apps.googleusercontent.com');
    expect(location.searchParams.get('redirect_uri')).toBe(
      'http://localhost:5000/api/auth/google/callback',
    );
    expect(location.searchParams.get('scope')).toBe('openid profile email');
    expect(location.searchParams.get('state')).toBeTruthy();
    expect(location.searchParams.get('nonce')).toBeTruthy();
  });
});

describe('GET /api/auth/google/callback', () => {
  it('sends the browser back to the client when the user denies access', async () => {
    const res = await request(app).get('/api/auth/google/callback?error=access_denied');

    expect(res.status).toBe(302);
    expect(res.headers.location).toBe('http://localhost:5173/login?error=auth_failed');
  });

  it('rejects a callback whose state does not match the session', async () => {
    const res = await request(app).get('/api/auth/google/callback?code=abc&state=forged');

    expect(res.status).toBe(302);
    expect(res.headers.location).toBe('http://localhost:5173/login?error=auth_failed');
  });
});

describe('unauthenticated access', () => {
  it('returns 401 from /api/auth/me', async () => {
    const res = await request(app).get('/api/auth/me');

    expect(res.status).toBe(401);
    expect((res.body as ErrorBody).error.code).toBe('UNAUTHORIZED');
  });

  it('treats logout without a session as a successful no-op', async () => {
    const res = await request(app).post('/api/auth/logout');

    expect(res.status).toBe(200);
    expect(res.body).toEqual({ success: true, data: { loggedOut: true } });
  });
});
