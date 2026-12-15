import { Router } from 'express';
import { requireAuth } from '../../middlewares/require-auth.middleware.js';
import {
  getCurrentUser,
  handleGoogleCallback,
  logout,
  startGoogleLogin,
} from './auth.controller.js';

export const authRouter: Router = Router();

authRouter.get('/google', startGoogleLogin);
authRouter.get('/google/callback', handleGoogleCallback);
authRouter.get('/me', requireAuth, getCurrentUser);
// POST (not GET) so a cross-site link cannot log the user out.
authRouter.post('/logout', logout);
