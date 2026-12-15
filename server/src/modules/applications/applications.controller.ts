import type { Request, RequestHandler } from 'express';
import { AppError } from '../../utils/app-error.js';
import {
  createApplication,
  deleteApplication,
  getApplication,
  listApplications,
  updateApplication,
} from './applications.service.js';
import {
  applicationIdParamsSchema,
  createApplicationSchema,
  listApplicationsQuerySchema,
  updateApplicationSchema,
} from './applications.validation.js';

/** The caller always comes from the verified session, never from the request body or URL. */
function currentUserId(req: Request): string {
  if (!req.user) {
    throw new AppError(401, 'UNAUTHORIZED', 'Authentication required');
  }
  return req.user.id;
}

export const createApplicationHandler: RequestHandler = async (req, res) => {
  const { application, created } = await createApplication(
    currentUserId(req),
    createApplicationSchema.parse(req.body),
  );
  res.status(created ? 201 : 200).json({ success: true, data: { application } });
};

export const listApplicationsHandler: RequestHandler = async (req, res) => {
  const data = await listApplications(
    currentUserId(req),
    listApplicationsQuerySchema.parse(req.query),
  );
  res.status(200).json({ success: true, data });
};

export const getApplicationHandler: RequestHandler = async (req, res) => {
  const { id } = applicationIdParamsSchema.parse(req.params);
  const application = await getApplication(currentUserId(req), id);
  res.status(200).json({ success: true, data: { application } });
};

export const updateApplicationHandler: RequestHandler = async (req, res) => {
  const { id } = applicationIdParamsSchema.parse(req.params);
  const application = await updateApplication(
    currentUserId(req),
    id,
    updateApplicationSchema.parse(req.body),
  );
  res.status(200).json({ success: true, data: { application } });
};

export const deleteApplicationHandler: RequestHandler = async (req, res) => {
  const { id } = applicationIdParamsSchema.parse(req.params);
  await deleteApplication(currentUserId(req), id);
  res.status(200).json({ success: true, data: { deleted: true } });
};
