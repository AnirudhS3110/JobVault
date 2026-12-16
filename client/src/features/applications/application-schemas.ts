import { z } from 'zod'
import { jobApplicationSchema, jobSchema } from '@/features/jobs/job-schemas'
import { paginationSchema } from '@/types/pagination'
import { APPLICATION_STATUSES } from '@/types/application-status'

/** What became of the job behind an application (docs/API.md "Applications"). */
export const AVAILABILITY_STATES = ['AVAILABLE', 'HIDDEN_BY_POSTER', 'REMOVED'] as const
export type AvailabilityState = (typeof AVAILABILITY_STATES)[number]

const availabilitySchema = z.object({
  state: z.enum(AVAILABILITY_STATES),
  // `FAKE_OR_MISLEADING` or `REMOVED_BY_CREATOR` for a removed job; any other text is treated as "no reason".
  reason: z.string().nullish(),
})

/**
 * One tracker record as the server returns it. Checked at run time because a wrong shape would crash a render, and
 * the error boundary (U3) would replace the whole page (docs/DECISIONS.md R8). `job` is `null` unless the state is `AVAILABLE`; the job
 * inside may or may not carry the caller's own `application` summary, so it is optional here.
 */
export const applicationSchema = z.object({
  id: z.string(),
  jobId: z.string(),
  status: z.enum(APPLICATION_STATUSES),
  savedAt: z.string(),
  appliedAt: z.string().nullish(),
  statusUpdatedAt: z.string(),
  notes: z.string().nullish(),
  createdAt: z.string(),
  updatedAt: z.string(),
  availability: availabilitySchema,
  job: jobSchema.extend({ application: jobApplicationSchema.nullish() }).nullable(),
})

export type TrackedApplication = z.infer<typeof applicationSchema>

/** `data` of `GET /api/applications`. */
export const applicationListSchema = z.object({
  applications: z.array(applicationSchema),
  pagination: paginationSchema,
})
export type ApplicationList = z.infer<typeof applicationListSchema>

/** `data` of `GET`, `PATCH` and (as far as the tracker is concerned) `POST /api/applications/:id`. */
export const applicationDetailSchema = z.object({ application: applicationSchema })
