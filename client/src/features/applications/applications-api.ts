import { z } from 'zod'
import {
  applicationDetailSchema,
  applicationListSchema,
  type ApplicationList,
  type TrackedApplication,
} from '@/features/applications/application-schemas'
import { jobApplicationSchema, type JobApplication } from '@/features/jobs/job-schemas'
import { apiDelete, apiGet, apiPatch, apiPost } from '@/services/api-client'
import { parseResponse } from '@/services/parse-response'
import type { ApplicationStatus } from '@/types/application-status'

/**
 * Query keys of the tracker. `all` covers every lane and every opened record: saving, un-saving, moving,
 * editing or removing invalidates it. A lane is one infinite query per status.
 */
export const applicationKeys = {
  all: ['applications'] as const,
  lane: (status: ApplicationStatus) => ['applications', 'list', status] as const,
  detail: (id: string) => ['applications', 'detail', id] as const,
}

/** Records per request: the server's maximum (docs/API.md "Applications"), so a lane is one request up to 100 cards. */
export const LANE_PAGE_SIZE = 100

/** An application id is 24 hex characters; anything else would be a 400 from the server, so it is never requested. */
export function isApplicationId(value: string): boolean {
  return /^[a-f0-9]{24}$/i.test(value)
}

// Saving a job needs only the id and status of the record it creates.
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

/** `GET /api/applications?status=&page=&limit=`: one page of one lane, newest status change first. */
export async function fetchApplicationsPage(status: ApplicationStatus, page: number, signal?: AbortSignal): Promise<ApplicationList> {
  const body = await apiGet<unknown>('/applications', { params: { status, page, limit: LANE_PAGE_SIZE }, signal })
  return parseResponse(applicationListSchema, body)
}

/** `GET /api/applications/:id`: one record with the full job (including its description) when available. */
export async function fetchApplication(id: string, signal?: AbortSignal): Promise<TrackedApplication> {
  const body = await apiGet<unknown>(`/applications/${id}`, { signal })
  return parseResponse(applicationDetailSchema, body).application
}

/** The fields `PATCH /api/applications/:id` accepts; send only the ones that changed. */
export interface ApplicationChanges {
  status?: ApplicationStatus
  /** At most 5000 characters; `null` clears it. */
  notes?: string | null
  /** `YYYY-MM-DD`; `null` clears it. */
  appliedAt?: string | null
}

export async function patchApplication(id: string, changes: ApplicationChanges): Promise<TrackedApplication> {
  const body = await apiPatch<unknown>(`/applications/${id}`, changes)
  return parseResponse(applicationDetailSchema, body).application
}
