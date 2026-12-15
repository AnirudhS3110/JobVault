import { http, HttpResponse } from 'msw'
import type { Job, JobApplication } from '@/features/jobs/job-schemas'
import { unauthorizedEnvelope } from '@/test/auth-handlers'

// Bodies follow docs/API.md ("Jobs" and "Applications"). Ids are 24 hex characters, as the server issues them.

export const JOB_ID = '665f1c2e9b1e8a0012345678'

export function makeJob(overrides: Partial<Job> = {}): Job {
  return {
    id: JOB_ID,
    title: 'Backend Engineer',
    company: 'Acme',
    description: 'Build APIs',
    sourceUrl: 'https://example.com/jobs/1',
    applicationUrl: 'https://example.com/apply',
    location: 'Remote',
    employmentType: 'Full-time',
    experience: '2+ years',
    salary: '$100k',
    internshipDuration: null,
    skills: ['Node.js', 'MongoDB'],
    closingDate: '2099-01-31T00:00:00.000Z',
    visibility: 'PUBLIC',
    createdBy: { name: 'Jane Doe', profilePicture: null },
    isOwner: false,
    application: null,
    createdAt: '2026-12-15T12:00:00.000Z',
    updatedAt: '2026-12-15T12:00:00.000Z',
    ...overrides,
  }
}

/** `count` distinct jobs, newest first like the server's list: "Job 1", "Job 2", ... */
export function makeJobs(count: number): Job[] {
  return Array.from({ length: count }, (_, index) =>
    makeJob({
      id: (index + 1).toString(16).padStart(24, '0'),
      title: `Job ${index + 1}`,
      company: `Company ${index + 1}`,
      description: null,
    }),
  )
}

export function notFoundEnvelope(message = 'Job not found') {
  return HttpResponse.json({ success: false, error: { code: 'NOT_FOUND', message } }, { status: 404 })
}

export function serverErrorEnvelope() {
  return HttpResponse.json(
    { success: false, error: { code: 'INTERNAL_SERVER_ERROR', message: 'Something went wrong' } },
    { status: 500 },
  )
}

/** The caller's tracker as the fake server keeps it: job id -> application. */
export type FakeApplications = Map<string, JobApplication>

/**
 * A small in-memory version of the jobs and applications endpoints, so a save really changes what the next
 * `GET` returns (the app refetches after a save; a static answer would undo the change on screen).
 * `GET /api/jobs` filters by `q` (every word in the title or company) and pages by `page` and `limit`.
 * Override one endpoint in a test with `server.use(...)` placed before these handlers.
 */
export function fakeJobsServer(all: readonly Job[]) {
  const applications: FakeApplications = new Map(all.flatMap((job) => (job.application ? [[job.id, job.application] as const] : [])))
  const listRequests: URL[] = []
  const saves: string[] = []
  const deletes: string[] = []

  const view = (job: Job): Job => ({ ...job, application: applications.get(job.id) ?? null })

  const handlers = [
    http.get('*/api/jobs', ({ request }) => {
      const url = new URL(request.url)
      listRequests.push(url)
      const words = (url.searchParams.get('q') ?? '').toLowerCase().split(/\s+/).filter(Boolean)
      const page = Number(url.searchParams.get('page') ?? 1)
      const limit = Number(url.searchParams.get('limit') ?? 20)
      const matching = all.filter((job) => words.every((word) => `${job.title} ${job.company}`.toLowerCase().includes(word)))
      const jobs = matching.slice((page - 1) * limit, page * limit).map(view)
      const totalPages = Math.ceil(matching.length / limit)
      return HttpResponse.json({ success: true, data: { jobs, pagination: { page, limit, total: matching.length, totalPages } } })
    }),
    http.get('*/api/jobs/:id', ({ params }) => {
      const job = all.find((candidate) => candidate.id === params.id)
      return job ? HttpResponse.json({ success: true, data: { job: view(job) } }) : notFoundEnvelope()
    }),
    http.post('*/api/applications', async ({ request }) => {
      const { jobId } = (await request.json()) as { jobId: string }
      saves.push(jobId)
      if (!all.some((job) => job.id === jobId)) return notFoundEnvelope()
      const existing = applications.get(jobId)
      const application: JobApplication = existing ?? { id: `a${jobId.slice(1)}`, status: 'SAVED' }
      applications.set(jobId, application)
      return HttpResponse.json({ success: true, data: { application } }, { status: existing ? 200 : 201 })
    }),
    http.delete('*/api/applications/:id', ({ params }) => {
      deletes.push(String(params.id))
      const entry = [...applications.entries()].find(([, application]) => application.id === params.id)
      if (!entry) return notFoundEnvelope('Application not found')
      applications.delete(entry[0])
      return HttpResponse.json({ success: true, data: { deleted: true } })
    }),
  ]

  return { handlers, applications, listRequests, saves, deletes }
}

export function exploreRaw(data: unknown) {
  return http.get('*/api/jobs', () => HttpResponse.json({ success: true, data }))
}

export function exploreFails() {
  return http.get('*/api/jobs', () => serverErrorEnvelope())
}

export function exploreUnauthorized() {
  return http.get('*/api/jobs', () => unauthorizedEnvelope())
}

export function jobDetail(job: Job) {
  return http.get(`*/api/jobs/${job.id}`, () => HttpResponse.json({ success: true, data: { job } }))
}

export function jobDetailNotFound(id: string = JOB_ID) {
  return http.get(`*/api/jobs/${id}`, () => notFoundEnvelope())
}

export function saveFails(status: number, code: string) {
  return http.post('*/api/applications', () =>
    HttpResponse.json({ success: false, error: { code, message: 'Refused' } }, { status }),
  )
}

export function unsaveFails(status: number, code: string) {
  return http.delete('*/api/applications/:id', () =>
    HttpResponse.json({ success: false, error: { code, message: 'Refused' } }, { status }),
  )
}
