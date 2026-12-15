import { z } from 'zod';
import { nullableDateField } from '../jobs/jobs.validation.js';
import { APPLICATION_STATUSES } from './application.model.js';

export const DEFAULT_APPLICATION_PAGE_SIZE = 50;
export const MAX_APPLICATION_PAGE_SIZE = 100;
const MAX_NOTES_LENGTH = 5000;

const objectId = (message: string) => z.string().regex(/^[0-9a-fA-F]{24}$/, message);

/** Bookmarking takes only the job id. The user is the signed-in caller, never a body field. */
export const createApplicationSchema = z.strictObject({
  jobId: objectId('Invalid job id'),
});

/** Partial update of the caller's own record. `savedAt`, `jobId`, `userId` cannot be changed. */
export const updateApplicationSchema = z
  .strictObject({
    status: z.enum(APPLICATION_STATUSES).optional(),
    notes: z
      .string()
      .trim()
      .max(MAX_NOTES_LENGTH)
      .nullable()
      .transform((value) => (value === '' ? null : value))
      .optional(),
    appliedAt: nullableDateField.optional(),
  })
  .refine((input) => Object.keys(input).length > 0, 'At least one field is required');

export const applicationIdParamsSchema = z.object({
  id: objectId('Invalid application id'),
});

export const listApplicationsQuerySchema = z.object({
  status: z.enum(APPLICATION_STATUSES).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce
    .number()
    .int()
    .min(1)
    .max(MAX_APPLICATION_PAGE_SIZE)
    .default(DEFAULT_APPLICATION_PAGE_SIZE),
});

export type CreateApplicationInput = z.infer<typeof createApplicationSchema>;
export type UpdateApplicationInput = z.infer<typeof updateApplicationSchema>;
export type ListApplicationsQuery = z.infer<typeof listApplicationsQuerySchema>;
