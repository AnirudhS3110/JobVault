import type { Job, JobApplication } from '@/features/jobs/job-schemas'
import type { ApplicationStatus } from '@/types/application-status'
import type { FakeRecord, fakeJobsServer } from '@/test/jobs-handlers'

/** A 24-hex record id, so the sheet's address check accepts it. */
export const appId = (n: number) => `ab${n.toString(16).padStart(22, '0')}`

type Fake = ReturnType<typeof fakeJobsServer>

let order = 0
/** Puts `job` in the fake tracker with a status. Later calls count as newer status changes unless `statusUpdatedAt` says otherwise. */
export function track(
  fake: Fake,
  job: Job,
  status: ApplicationStatus,
  extra: Partial<FakeRecord> & { id?: string } = {},
): JobApplication {
  const { id = appId(++order), ...record } = extra
  const stamp = new Date(Date.UTC(2026, 11, 1, 10, 0, 0) + order * 60_000).toISOString()
  const application = { id, status }
  fake.applications.set(job.id, application)
  fake.records.set(id, { notes: null, appliedAt: null, savedAt: stamp, statusUpdatedAt: stamp, ...record })
  return application
}
