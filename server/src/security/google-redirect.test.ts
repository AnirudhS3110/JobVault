import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../app.js';
import { startTestDatabase, stopTestDatabase } from '../test/database.js';

// docs/TEST_PLAN.md 2.16, the sign-in part. This file uses the REAL Google strategy (no fake), so it
// must stay in its own file: the fake strategy is global Passport state (KNOWN_ISSUES 2.3).

let app: ReturnType<typeof createApp>;

beforeAll(async () => {
  await startTestDatabase();
  app = createApp();
});
afterAll(stopTestDatabase);

describe('the sign-in redirect and its error redirects', () => {
  it('never carries the Google client secret, the session secret or the database URI', async () => {
    const res = await request(app).get('/api/auth/google');

    expect(res.status).toBe(302);
    const everything = JSON.stringify({ headers: res.headers, text: res.text });
    for (const secret of [process.env.GOOGLE_CLIENT_SECRET, process.env.SESSION_SECRET, process.env.MONGODB_URI]) {
      expect(secret).toBeTruthy();
      expect(everything).not.toContain(secret ?? 'unreachable');
    }
    expect(new URL(res.headers.location as string).searchParams.has('client_secret')).toBe(false);
  });

  it('sets the session cookie HttpOnly and SameSite=Lax before sending the user to Google', async () => {
    const res = await request(app).get('/api/auth/google');

    const raw: unknown = res.headers['set-cookie'];
    const cookies = Array.isArray(raw) ? (raw as string[]) : [];
    const session = cookies.find((cookie) => cookie.startsWith('jobvault.sid='));
    expect(session).toBeDefined();
    expect(session).toMatch(/;\s*HttpOnly/i);
    expect(session).toMatch(/;\s*SameSite=Lax/i);
  });

  it.each([
    '/api/auth/google/callback?error=%3Cscript%3Ealert(1)%3C%2Fscript%3E',
    '/api/auth/google/callback?error=access_denied&error_description=%3Cimg%20src%3Dx%3E',
    '/api/auth/google/callback?code=%24ne&state=%7B%22%24ne%22%3Anull%7D',
  ])('answers %s with the fixed failure redirect and echoes nothing', async (path) => {
    const res = await request(app).get(path);

    expect(res.status).toBe(302);
    expect(res.headers.location).toBe('http://localhost:5173/login?error=auth_failed');
    expect(res.text).not.toContain('script');
    expect(res.text).not.toContain('<img');
  });

  it('does not sign anyone in when a forged unsigned id_token is put in the callback URL', async () => {
    const agent = request.agent(app);

    const res = await agent.get('/api/auth/google/callback?id_token=eyJhbGciOiJub25lIn0.e30.');

    // Without a code and a matching state the real strategy starts a new Google sign-in instead.
    expect(res.status).toBe(302);
    expect(res.headers.location).not.toBe('http://localhost:5173/');
    expect(new URL(res.headers.location as string).origin).toBe('https://accounts.google.com');
    expect((await agent.get('/api/auth/me')).status).toBe(401);
  });
});
