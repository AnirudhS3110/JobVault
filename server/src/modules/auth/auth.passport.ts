import passport from 'passport';
import OpenIDConnectStrategy from 'passport-openidconnect';
import { env } from '../../config/env.js';
import { findOrCreateGoogleUser, findUserById, toPublicUser } from './auth.service.js';
import { parseGoogleClaims } from './auth.validation.js';

export const GOOGLE_STRATEGY_NAME = 'google';

export async function authenticateGoogleUser(idToken: string | object): Promise<Express.User> {
  const claims = parseGoogleClaims(idToken);
  const user = await findOrCreateGoogleUser(claims);
  return toPublicUser(user);
}

export function configurePassport(): void {
  passport.use(
    GOOGLE_STRATEGY_NAME,
    new OpenIDConnectStrategy(
      {
        issuer: 'https://accounts.google.com',
        authorizationURL: 'https://accounts.google.com/o/oauth2/v2/auth',
        tokenURL: 'https://oauth2.googleapis.com/token',
        userInfoURL: 'https://openidconnect.googleapis.com/v1/userinfo',
        clientID: env.GOOGLE_CLIENT_ID,
        clientSecret: env.GOOGLE_CLIENT_SECRET,
        callbackURL: env.GOOGLE_CALLBACK_URL,
        scope: ['profile', 'email'],
        // The library always verifies `state`; this additionally enables the `nonce` check.
        nonce: 'true',
      },
      // Five arguments: the library then skips the userinfo call and passes the ID token,
      // whose claims (including email_verified and picture) we validate ourselves.
      (
        _issuer: string,
        _profile: object,
        _context: object,
        idToken: string | object,
        done: OpenIDConnectStrategy.VerifyCallback,
      ) => {
        authenticateGoogleUser(idToken).then(
          (user) => done(null, user),
          (err: unknown) => done(err instanceof Error ? err : new Error('Authentication failed')),
        );
      },
    ),
  );

  // Only the user ID is stored in the session.
  passport.serializeUser((user, done) => {
    done(null, user.id);
  });

  passport.deserializeUser((id: string, done) => {
    findUserById(id).then(
      // A missing user (or malformed ID) invalidates the session instead of raising an error.
      (user) => done(null, user ? toPublicUser(user) : false),
      () => done(null, false),
    );
  });
}
