import type { Express, Request } from 'express';
import passport from 'passport';
import request from 'supertest';
import { authenticateGoogleUser } from '../modules/auth/auth.passport.js';

export interface TestGoogleClaims {
  sub: string;
  email: string;
  email_verified: boolean;
  name?: string;
  picture?: string;
}

export const validClaims: TestGoogleClaims = {
  sub: 'google-sub-1',
  email: 'jane@example.com',
  email_verified: true,
  name: 'Jane Doe',
  picture: 'https://example.com/jane.png',
};

export function idToken(claims: object): string {
  const encode = (value: object): string => Buffer.from(JSON.stringify(value)).toString('base64url');
  return `${encode({ alg: 'RS256' })}.${encode(claims)}.signature`;
}

export function callbackPath(claims: object): string {
  return `/api/auth/google/callback?id_token=${encodeURIComponent(idToken(claims))}`;
}

// Stands in for Google: the "callback" carries the ID token directly, and everything after
// it (claim validation, user creation, session login) is the real application code.
class FakeGoogleStrategy {
  name = 'google';

  authenticate(this: passport.StrategyCreated<FakeGoogleStrategy>, req: Request): void {
    const token = typeof req.query.id_token === 'string' ? req.query.id_token : '';
    authenticateGoogleUser(token).then(
      (user) => this.success(user),
      (err: unknown) => this.error(err),
    );
  }
}

/**
 * Replaces the global "google" Passport strategy with the fake one. Passport state is global,
 * so call this only from test files that never exercise the real strategy.
 */
export function registerFakeGoogleStrategy(): void {
  passport.use('google', new FakeGoogleStrategy() as unknown as passport.Strategy);
}

/** Returns a supertest agent holding a real session for the given Google identity. */
export async function loginAgent(
  app: Express,
  claims: TestGoogleClaims,
): Promise<ReturnType<typeof request.agent>> {
  const agent = request.agent(app);
  const res = await agent.get(callbackPath(claims));
  if (res.status !== 302 || res.headers.location?.includes('auth_failed')) {
    throw new Error('Test sign-in failed');
  }
  return agent;
}
