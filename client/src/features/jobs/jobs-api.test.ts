import { describe, expect, it } from 'vitest'
import { fetchExploreJobs, fetchJob, isJobId, jobKeys } from '@/features/jobs/jobs-api'
import { server } from '@/test/msw-server'
import { exploreRaw, fakeJobsServer, jobDetail, JOB_ID, makeJob, makeJobs } from '@/test/jobs-handlers'

describe('isJobId', () => {
  it('accepts 24 hex characters only', () => {
    expect(isJobId(JOB_ID)).toBe(true)
    expect(isJobId('abc')).toBe(false)
    expect(isJobId(`${JOB_ID}0`)).toBe(false)
    expect(isJobId('zzzzzzzzzzzzzzzzzzzzzzzz')).toBe(false)
  })
})

describe('jobKeys', () => {
  it('puts every jobs query under one prefix so one invalidation reaches them all', () => {
    expect(jobKeys.explore({ q: 'a', page: 1 }).slice(0, 1)).toEqual(jobKeys.all)
    expect(jobKeys.detail(JOB_ID).slice(0, 1)).toEqual(jobKeys.all)
  })
})

describe('fetchExploreJobs', () => {
  it('asks for the page with the server default limit and leaves out an empty search', async () => {
    const fake = fakeJobsServer(makeJobs(3))
    server.use(...fake.handlers)

    const result = await fetchExploreJobs({ q: '', page: 2 })

    expect(result.pagination).toMatchObject({ page: 2, limit: 20 })
    const url = fake.listRequests[0]
    expect(url?.searchParams.get('page')).toBe('2')
    expect(url?.searchParams.get('limit')).toBe('20')
    expect(url?.searchParams.has('q')).toBe(false)
  })

  it('sends the search text', async () => {
    const fake = fakeJobsServer(makeJobs(3))
    server.use(...fake.handlers)

    await fetchExploreJobs({ q: 'job 2', page: 1 })

    expect(fake.listRequests[0]?.searchParams.get('q')).toBe('job 2')
  })

  it('rejects an answer of the wrong shape with INVALID_RESPONSE', async () => {
    server.use(exploreRaw({ jobs: [{ id: 1 }] }))

    await expect(fetchExploreJobs({ q: '', page: 1 })).rejects.toMatchObject({ code: 'INVALID_RESPONSE' })
  })

  it('accepts a job without a creator, a picture or optional fields', async () => {
    const job = makeJob({ createdBy: null, location: null, closingDate: null, skills: [] })
    server.use(exploreRaw({ jobs: [job], pagination: { page: 1, limit: 20, total: 1, totalPages: 1 } }))

    const result = await fetchExploreJobs({ q: '', page: 1 })

    expect(result.jobs[0]?.createdBy).toBeNull()
  })
})

describe('fetchJob', () => {
  it('returns the job with its description', async () => {
    server.use(jobDetail(makeJob({ description: 'Build APIs' })))

    await expect(fetchJob(JOB_ID)).resolves.toMatchObject({ id: JOB_ID, description: 'Build APIs' })
  })
})
