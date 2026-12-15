import { jobDetailSchema, jobListSchema, type Job, type JobList } from '@/features/jobs/job-schemas'
import { apiGet } from '@/services/api-client'
import { parseResponse } from '@/services/parse-response'

export interface ExploreParams {
  /** Search text, already trimmed and at most 100 characters; empty means no search. */
  q: string
  /** Starts at 1. */
  page: number
}

/** Jobs per page: the server's default (docs/API.md "Jobs"). */
export const EXPLORE_PAGE_SIZE = 20

/** Query keys of the jobs feature. Mutations that change jobs or applications invalidate `jobKeys.all`. */
export const jobKeys = {
  all: ['jobs'] as const,
  explore: (params: ExploreParams) => ['jobs', 'explore', params] as const,
  detail: (id: string) => ['jobs', 'detail', id] as const,
}

/** A job id is 24 hex characters; anything else would be a 400 from the server, so it is never requested. */
export function isJobId(value: string): boolean {
  return /^[a-f0-9]{24}$/i.test(value)
}

export async function fetchExploreJobs(params: ExploreParams, signal?: AbortSignal): Promise<JobList> {
  const body = await apiGet<unknown>('/jobs', {
    params: { q: params.q || undefined, page: params.page, limit: EXPLORE_PAGE_SIZE },
    signal,
  })
  return parseResponse(jobListSchema, body)
}

export async function fetchJob(id: string, signal?: AbortSignal): Promise<Job> {
  const body = await apiGet<unknown>(`/jobs/${id}`, { signal })
  return parseResponse(jobDetailSchema, body).job
}
