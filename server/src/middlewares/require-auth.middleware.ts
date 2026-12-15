import type { RequestHandler } from 'express';
import { AppError } from '../utils/app-error.js';

/** Rejects requests without a valid session. The user is always taken from the session. */
export const requireAuth: RequestHandler = (req, _res, next) => {
  if (!req.isAuthenticated()) {
    next(new AppError(401, 'UNAUTHORIZED', 'Authentication required'));
    return;
  }
  next();
};
