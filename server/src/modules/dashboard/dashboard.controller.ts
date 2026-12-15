import type { Request, RequestHandler } from 'express';
import { AppError } from '../../utils/app-error.js';
import { getDashboard } from './dashboard.service.js';

/** The caller always comes from the verified session, never from the request. */
function currentUserId(req: Request): string {
  if (!req.user) {
    throw new AppError(401, 'UNAUTHORIZED', 'Authentication required');
  }
  return req.user.id;
}

export const getDashboardHandler: RequestHandler = async (req, res) => {
  const data = await getDashboard(currentUserId(req));
  res.status(200).json({ success: true, data });
};
