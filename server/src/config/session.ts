import MongoStore from 'connect-mongo';
import type { CookieOptions, RequestHandler } from 'express';
import session from 'express-session';
import mongoose from 'mongoose';
import { env } from './env.js';

export const SESSION_COOKIE_NAME = 'jobvault.sid';
const SESSION_MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000;

/** Options used to set the session cookie; logout must clear it with the same attributes. */
export const SESSION_COOKIE_OPTIONS: CookieOptions = {
  httpOnly: true,
  sameSite: 'lax',
  secure: env.NODE_ENV === 'production',
};

/**
 * Server-side sessions stored in MongoDB. The cookie only carries an opaque
 * session ID. Requires an established Mongoose connection.
 */
export function createSessionMiddleware(): RequestHandler {
  return session({
    name: SESSION_COOKIE_NAME,
    secret: env.SESSION_SECRET,
    resave: false,
    saveUninitialized: false,
    store: MongoStore.create({
      client: mongoose.connection.getClient(),
      ttl: SESSION_MAX_AGE_MS / 1000,
    }),
    cookie: { ...SESSION_COOKIE_OPTIONS, maxAge: SESSION_MAX_AGE_MS },
  });
}
