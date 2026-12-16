import { QueryClientProvider } from '@tanstack/react-query'
import { act, renderHook, waitFor } from '@testing-library/react'
import { http } from 'msw'
import type { ReactNode } from 'react'
import { toast } from 'sonner'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createAppQueryClient } from '@/app/app-query-client'
import type { TrackedApplication } from '@/features/applications/application-schemas'
import { fetchApplicationsPage } from '@/features/applications/applications-api'
import { useMoveApplications, useRemoveApplications } from '@/features/applications/use-bulk-tracker-actions'
import { fakeJobsServer, makeJobs, serverErrorEnvelope } from '@/test/jobs-handlers'
import { server } from '@/test/msw-server'
import { track } from '@/test/tracker-fixtures'
import { APPLICATION_STATUSES } from '@/types/application-status'

let toastSuccess: ReturnType<typeof vi.spyOn>
let toastError: ReturnType<typeof vi.spyOn>
beforeEach(() => {
  toastSuccess = vi.spyOn(toast, 'success')
  toastError = vi.spyOn(toast, 'error')
})
afterEach(() => {
  vi.restoreAllMocks()
})

/** Three tracked jobs (Job 1 and Job 2 Saved, Job 3 Applied) on the fake server, and their records as the API returns them. */
async function setup() {
  const jobs = makeJobs(3)
  const fake = fakeJobsServer(jobs)
  track(fake, jobs[0]!, 'SAVED')
  track(fake, jobs[1]!, 'SAVED')
  track(fake, jobs[2]!, 'APPLIED')
  server.use(...fake.handlers)
  const pages = await Promise.all(APPLICATION_STATUSES.map((status) => fetchApplicationsPage(status, 1)))
  const records = pages.flatMap((page) => page.applications)
  const byTitle = (title: string): TrackedApplication => records.find((record) => record.job?.title === title)!
  const queryClient = createAppQueryClient()
  const wrapper = ({ children }: { children: ReactNode }) => <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  return { fake, byTitle, wrapper }
}

describe('useMoveApplications', () => {
  it('changes every row with one request each and says it once, leaving out rows that already have the status', async () => {
    const { fake, byTitle, wrapper } = await setup()
    const { result } = renderHook(() => useMoveApplications(), { wrapper })

    await act(() => result.current.moveMany([byTitle('Job 1'), byTitle('Job 2'), byTitle('Job 3')], 'APPLIED'))

    expect(fake.patches.map((patch) => patch.body)).toEqual([{ status: 'APPLIED' }, { status: 'APPLIED' }])
    expect(fake.patches.map((patch) => patch.id).sort()).toEqual([byTitle('Job 1').id, byTitle('Job 2').id].sort())
    expect(toastSuccess).toHaveBeenCalledTimes(1)
    expect(toastSuccess).toHaveBeenCalledWith('Moved 2 jobs to Applied')
    expect(toastError).not.toHaveBeenCalled()
    expect(result.current.isPending).toBe(false)
  })

  it('says "1 job" for one row', async () => {
    const { byTitle, wrapper } = await setup()
    const { result } = renderHook(() => useMoveApplications(), { wrapper })

    await act(() => result.current.moveMany([byTitle('Job 1')], 'OFFER'))

    expect(toastSuccess).toHaveBeenCalledWith('Moved 1 job to Offer')
  })

  it('sends nothing and says nothing when every row already has the status', async () => {
    const { fake, byTitle, wrapper } = await setup()
    const { result } = renderHook(() => useMoveApplications(), { wrapper })

    await act(() => result.current.moveMany([byTitle('Job 3')], 'APPLIED'))

    expect(fake.patches).toEqual([])
    expect(toastSuccess).not.toHaveBeenCalled()
    expect(toastError).not.toHaveBeenCalled()
  })

  it('reports a partial failure once, with how many kept their status', async () => {
    const { fake, byTitle, wrapper } = await setup()
    fake.refusePatch.add(byTitle('Job 2').id)
    const { result } = renderHook(() => useMoveApplications(), { wrapper })

    await act(() => result.current.moveMany([byTitle('Job 1'), byTitle('Job 2')], 'INTERVIEW'))

    expect(toastSuccess).not.toHaveBeenCalled()
    expect(toastError).toHaveBeenCalledTimes(1)
    expect(toastError).toHaveBeenCalledWith('Moved 1 of 2 jobs to Interview', { description: '1 job could not be changed and kept its old status.' })
  })

  it('reports one error when every row is refused', async () => {
    const { fake, byTitle, wrapper } = await setup()
    fake.refusePatch.add(byTitle('Job 1').id)
    fake.refusePatch.add(byTitle('Job 2').id)
    const { result } = renderHook(() => useMoveApplications(), { wrapper })

    await act(() => result.current.moveMany([byTitle('Job 1'), byTitle('Job 2')], 'INTERVIEW'))

    expect(toastSuccess).not.toHaveBeenCalled()
    expect(toastError).toHaveBeenCalledTimes(1)
    expect(toastError).toHaveBeenCalledWith("Couldn't change the status", expect.anything())
  })
})

describe('useRemoveApplications', () => {
  it('deletes every row and says it once; a row that is already gone counts as removed', async () => {
    const { fake, byTitle, wrapper } = await setup()
    const gone: TrackedApplication = { ...byTitle('Job 2'), id: 'f'.repeat(24) }
    const { result } = renderHook(() => useRemoveApplications(), { wrapper })

    await act(() => result.current.mutateAsync([byTitle('Job 1'), gone]))

    expect(fake.deletes.sort()).toEqual([byTitle('Job 1').id, gone.id].sort())
    expect(toastSuccess).toHaveBeenCalledTimes(1)
    expect(toastSuccess).toHaveBeenCalledWith('Removed 2 jobs from your tracker')
    expect(toastError).not.toHaveBeenCalled()
  })

  it('reports a partial failure once and drops only the rows that were removed from the cache', async () => {
    const { byTitle, wrapper } = await setup()
    const refused = byTitle('Job 2')
    server.use(http.delete('*/api/applications/:id', ({ params }) => (params.id === refused.id ? serverErrorEnvelope() : undefined)))
    const { result } = renderHook(() => useRemoveApplications(), { wrapper })

    const outcome = await act(() => result.current.mutateAsync([byTitle('Job 1'), refused]))

    await waitFor(() => expect(toastError).toHaveBeenCalledTimes(1))
    expect(outcome.removed.map((record) => record.id)).toEqual([byTitle('Job 1').id])
    expect(outcome.failed).toBe(1)
    expect(toastSuccess).not.toHaveBeenCalled()
    expect(toastError).toHaveBeenCalledWith('Removed 1 of 2 jobs from your tracker', { description: '1 job could not be removed and is still in your tracker.' })
  })

  it('reports one error when nothing could be removed', async () => {
    const { byTitle, wrapper } = await setup()
    server.use(http.delete('*/api/applications/:id', () => serverErrorEnvelope()))
    const { result } = renderHook(() => useRemoveApplications(), { wrapper })

    await act(() => result.current.mutateAsync([byTitle('Job 1'), byTitle('Job 2')]))

    expect(toastSuccess).not.toHaveBeenCalled()
    expect(toastError).toHaveBeenCalledTimes(1)
    expect(toastError).toHaveBeenCalledWith("Couldn't remove these jobs from your tracker", expect.anything())
  })
})
