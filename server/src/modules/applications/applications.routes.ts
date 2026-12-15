import { Router } from 'express';
import { requireAuth } from '../../middlewares/require-auth.middleware.js';
import {
  createApplicationHandler,
  deleteApplicationHandler,
  getApplicationHandler,
  listApplicationsHandler,
  updateApplicationHandler,
} from './applications.controller.js';

export const applicationsRouter: Router = Router();

applicationsRouter.use(requireAuth);

applicationsRouter.post('/', createApplicationHandler);
applicationsRouter.get('/', listApplicationsHandler);
applicationsRouter.get('/:id', getApplicationHandler);
applicationsRouter.patch('/:id', updateApplicationHandler);
applicationsRouter.delete('/:id', deleteApplicationHandler);
