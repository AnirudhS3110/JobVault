import { z } from 'zod'
import { jobApplicationSchema, type JobApplication } from '@/features/jobs/job-schemas'
import { apiDelete, apiPost } from '@/services/api-client'
import { parseResponse } from '@/services/parse-response'

/** Query keys of the tracker. Saving or un-saving a job invalidates `applicationKeys.all`. */
export const applicationKeys = {
  all: ['applications'] as const,
}

// Stage 5 needs only the id and status of the record it creates; Stage 6 reads the whole object.
const createdSchema = z.object({ application: jobApplicationSchema })

/** `POST /api/applications`: 201 for a new record, 200 for one that already existed; both mean "saved". */
export async function createApplication(jobId: string): Promise<JobApplication> {
  const body = await apiPost<unknown>('/applications', { jobId })
  return parseResponse(createdSchema, body).application
}

/** `DELETE /api/applications/:id`: removes the caller's record, whatever its status. */
export async function deleteApplication(applicationId: string): Promise<void> {
  await apiDelete<unknown>(`/applications/${applicationId}`)
}
