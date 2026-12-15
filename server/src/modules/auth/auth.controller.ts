import type { RequestHandler } from 'express';
import passport from 'passport';
import { env } from '../../config/env.js';
import { SESSION_COOKIE_NAME, SESSION_COOKIE_OPTIONS } from '../../config/session.js';
import { GOOGLE_STRATEGY_NAME } from './auth.passport.js';

const LOGIN_FAILURE_URL = `${env.CLIENT_URL}/login?error=auth_failed`;

// passport.authenticate() is typed as returning `any`; it always returns Express middleware.
export const startGoogleLogin = passport.authenticate(GOOGLE_STRATEGY_NAME) as RequestHandler;

export const handleGoogleCallback: RequestHandler = (req, res, next) => {
  const authenticate = passport.authenticate(
    GOOGLE_STRATEGY_NAME,
    (err: unknown, user?: Express.User | false) => {
      if (err || !user) {
        // The browser is mid-redirect, so send it back to the client instead of returning JSON.
        console.warn('Google sign-in failed:', err instanceof Error ? err.message : 'no user');
        res.redirect(LOGIN_FAILURE_URL);
        return;
      }

      // Passport regenerates the session on login, preventing session fixation.
      req.logIn(user, (loginErr) => {
        if (loginErr) {
          next(loginErr);
          return;
        }
        res.redirect(env.CLIENT_URL);
      });
    },
  ) as RequestHandler;

  authenticate(req, res, next);
};

export const getCurrentUser: RequestHandler = (req, res) => {
  res.status(200).json({ success: true, data: { user: req.user } });
};

export const logout: RequestHandler = (req, res, next) => {
  req.logout((logoutErr) => {
    if (logoutErr) {
      next(logoutErr);
      return;
    }

    req.session.destroy((destroyErr) => {
      if (destroyErr) {
        next(destroyErr);
        return;
      }
      res.clearCookie(SESSION_COOKIE_NAME, SESSION_COOKIE_OPTIONS);
      res.status(200).json({ success: true, data: { loggedOut: true } });
    });
  });
};
