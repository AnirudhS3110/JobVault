import { describe, expect, it } from 'vitest'
import { PENDING_APPLICATION_ID, withApplication } from '@/features/jobs/job-cache'
import { JOB_ID, makeJob, makeJobs } from '@/test/jobs-handlers'

const saved = { id: 'a'.repeat(24), status: 'SAVED' as const }
const page = (jobs = makeJobs(3)) => ({ jobs, pagination: { page: 1, limit: 20, total: jobs.length, totalPages: 1 } })

describe('withApplication', () => {
  it('uses a recognisable id for a save that has not been answered', () => {
    expect(PENDING_APPLICATION_ID).toBe('pending')
  })

  it('sets the application of one job in a page of jobs and leaves the others alone', () => {
    const before = page()
    const target = before.jobs[1]?.id ?? ''

    const after = withApplication(before, target, saved) as ReturnType<typeof page>

    expect(after.jobs.map((job) => job.application)).toEqual([null, saved, null])
    expect(after.pagination).toEqual(before.pagination)
  })

  it('clears the application again', () => {
    const before = page([makeJob({ application: saved })])

    const after = withApplication(before, JOB_ID, null) as ReturnType<typeof page>

    expect(after.jobs[0]?.application).toBeNull()
  })

  it('sets the application of a single cached job (the job page)', () => {
    const after = withApplication(makeJob(), JOB_ID, saved)

    expect(after).toMatchObject({ id: JOB_ID, application: saved })
  })

  it('returns anything else unchanged: another job, a page without the job, other cached data', () => {
    const job = makeJob()
    const other = page()
    const unrelated = { counts: { saved: 1 } }

    expect(withApplication(job, 'f'.repeat(24), saved)).toBe(job)
    expect(withApplication(other, JOB_ID, saved)).toBe(other)
    expect(withApplication(unrelated, JOB_ID, saved)).toBe(unrelated)
    expect(withApplication(undefined, JOB_ID, saved)).toBeUndefined()
  })
})
