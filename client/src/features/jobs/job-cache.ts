import { jobListSchema, jobSchema, type JobApplication } from '@/features/jobs/job-schemas'

/** The `application` of a job whose save request has not been answered yet; its real id is not known. */
export const PENDING_APPLICATION_ID = 'pending'

/**
 * Returns `data` with the caller's `application` replaced on the job `jobId`, wherever the cached value holds it:
 * a page of jobs (Explore, My Contributions) or one job (detail). Anything else is returned unchanged.
 * The job lists and details of every cached query go through this, so the "Saved" state is the same everywhere.
 */
export function withApplication(data: unknown, jobId: string, application: JobApplication | null): unknown {
  const list = jobListSchema.safeParse(data)
  if (list.success) {
    if (!list.data.jobs.some((job) => job.id === jobId)) return data
    return { ...list.data, jobs: list.data.jobs.map((job) => (job.id === jobId ? { ...job, application } : job)) }
  }
  const job = jobSchema.safeParse(data)
  if (job.success && job.data.id === jobId) return { ...job.data, application }
  return data
}

