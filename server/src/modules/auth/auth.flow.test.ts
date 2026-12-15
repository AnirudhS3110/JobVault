import mongoose from 'mongoose';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../../app.js';
import { callbackPath, registerFakeGoogleStrategy, validClaims } from '../../test/auth.js';
import { clearTestDatabase, startTestDatabase, stopTestDatabase } from '../../test/database.js';
import { User } from './user.model.js';

interface MeBody {
  success: true;
  data: { user: Record<string, unknown> };
}

const CLIENT_URL = 'http://localhost:5173';

async function sessionCount(): Promise<number> {
  return mongoose.connection.db?.collection('sessions').countDocuments() ?? 0;
}

let app: ReturnType<typeof createApp>;

beforeAll(async () => {
  await startTestDatabase();
  await User.init();
  app = createApp();
  registerFakeGoogleStrategy();
});
afterAll(stopTestDatabase);
beforeEach(clearTestDatabase);

describe('sign-in flow', () => {
  it('creates a user, starts an HTTP-only session and exposes the user at /me', async () => {
    const agent = request.agent(app);

    const login = await agent.get(callbackPath(validClaims));
    expect(login.status).toBe(302);
    expect(login.headers.location).toBe(CLIENT_URL);

    const cookie = (login.headers['set-cookie'] as unknown as string[]).join(';');
    expect(cookie).toContain('jobvault.sid=');
    expect(cookie).toContain('HttpOnly');
    expect(cookie).toContain('SameSite=Lax');
    expect(await User.countDocuments()).toBe(1);
    expect(await sessionCount()).toBe(1);

    const me = await agent.get('/api/auth/me');
    const body = me.body as MeBody;
    expect(me.status).toBe(200);
    expect(body.data.user).toMatchObject({
      email: 'jane@example.com',
      name: 'Jane Doe',
      profilePicture: 'https://example.com/jane.png',
    });
    expect(body.data.user).not.toHaveProperty('googleId');
  });

  it('reuses the existing user when the same Google account signs in again', async () => {
    await request.agent(app).get(callbackPath(validClaims));
    await request.agent(app).get(callbackPath(validClaims));

    expect(await User.countDocuments()).toBe(1);
  });

  it('redirects to the client login page when the ID token is invalid', async () => {
    const agent = request.agent(app);
    const res = await agent.get('/api/auth/google/callback?id_token=garbage');

    expect(res.status).toBe(302);
    expect(res.headers.location).toBe(`${CLIENT_URL}/login?error=auth_failed`);
    expect((await agent.get('/api/auth/me')).status).toBe(401);
    expect(await User.countDocuments()).toBe(0);
  });

  it('refuses sign-in when the Google email is not verified', async () => {
    const agent = request.agent(app);
    const res = await agent.get(callbackPath({ ...validClaims, email_verified: false }));

    expect(res.headers.location).toBe(`${CLIENT_URL}/login?error=auth_failed`);
    expect((await agent.get('/api/auth/me')).status).toBe(401);
    expect(await User.countDocuments()).toBe(0);
  });
});

describe('session handling', () => {
  it('logout destroys the stored session and clears the cookie', async () => {
    const agent = request.agent(app);
    await agent.get(callbackPath(validClaims));
    expect(await sessionCount()).toBe(1);

    const res = await agent.post('/api/auth/logout');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ success: true, data: { loggedOut: true } });
    expect((res.headers['set-cookie'] as unknown as string[]).join(';')).toMatch(
      /jobvault\.sid=;.*Expires=Thu, 01 Jan 1970/,
    );

    expect((await agent.get('/api/auth/me')).status).toBe(401);
    expect(await sessionCount()).toBe(0);
  });

  it('invalidates the session when the user no longer exists', async () => {
    const agent = request.agent(app);
    await agent.get(callbackPath(validClaims));
    await User.deleteMany({});

    expect((await agent.get('/api/auth/me')).status).toBe(401);
  });
});
