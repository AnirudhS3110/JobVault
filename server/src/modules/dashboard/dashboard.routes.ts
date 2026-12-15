import { Router } from 'express';
import { requireAuth } from '../../middlewares/require-auth.middleware.js';
import { getDashboardHandler } from './dashboard.controller.js';

export const dashboardRouter: Router = Router();

dashboardRouter.use(requireAuth);

dashboardRouter.get('/', getDashboardHandler);
