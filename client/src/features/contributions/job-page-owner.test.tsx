import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { toast } from 'sonner'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { backTarget } from '@/features/jobs/back-target'
import { fakeContributionsServer, makeOwnedJobs } from '@/test/contributions-handlers'
import { meSignedIn } from '@/test/auth-handlers'
import { makeJob } from '@/test/jobs-handlers'
import { server } from '@/test/msw-server'
import { renderApp } from '@/test/render'

const LOAD_WAIT = { timeout: 3000 }
const ID = '000000000000000000000001'
const THEIRS = 'b'.repeat(24)

let toastSuccess: ReturnType<typeof vi.spyOn>
beforeEach(() => {
  toastSuccess = vi.spyOn(toast, 'success')
})
afterEach(() => {
  vi.restoreAllMocks()
})

function open(path: string) {
  const fake = fakeContributionsServer(makeOwnedJobs(3), [makeJob({ id: THEIRS, title: 'Theirs', visibility: 'PUBLIC' })])
  server.use(meSignedIn(), ...fake.handlers)
  return { fake, ...renderApp(path) }
}

describe('a job page, for its creator', () => {
  it('offers Edit, Make private and Delete', async () => {
    open(`/jobs/${ID}`)
    expect(await screen.findByRole('heading', { level: 1, name: 'Job 1' }, LOAD_WAIT)).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Edit Job 1' })).toHaveAttribute('href', `/contributions/${ID}/edit`)
    expect(screen.getByRole('button', { name: 'Make private: Job 1' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'More actions for Job 1' })).toBeInTheDocument()
  })

  it('offers nothing of the kind on somebody else’s job', async () => {
    open(`/jobs/${THEIRS}`)
    expect(await screen.findByRole('heading', { level: 1, name: 'Theirs' }, LOAD_WAIT)).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: /^Edit/ })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Make .* (private|public)/ })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /More actions/ })).not.toBeInTheDocument()
  })

  it('makes the job private and shows it at once on the page', async () => {
    const user = userEvent.setup()
    const { fake } = open(`/jobs/${ID}`)
    await user.click(await screen.findByRole('button', { name: 'Make private: Job 1' }, LOAD_WAIT))
    await user.click(await screen.findByRole('button', { name: 'Make private' }))

    await waitFor(() => expect(toastSuccess).toHaveBeenCalledWith('Made private'), LOAD_WAIT)
    expect(fake.patches).toEqual([{ id: ID, body: { visibility: 'PRIVATE' } }])
    expect(await screen.findByRole('button', { name: 'Make public: Job 1' }, LOAD_WAIT)).toBeInTheDocument()
    expect(screen.getByText('Private')).toBeInTheDocument()
  })

  it('deletes the job and leaves for My contributions, where it is gone', async () => {
    const user = userEvent.setup()
    const { fake, router } = open(`/jobs/${ID}`)
    await user.click(await screen.findByRole('button', { name: 'More actions for Job 1' }, LOAD_WAIT))
    await user.click(await screen.findByRole('menuitem', { name: 'Delete…' }))
    const dialog = await screen.findByRole('alertdialog')
    await user.click(within(dialog).getByRole('radio', { name: /Remove it/ }))
    await user.click(within(dialog).getByRole('button', { name: 'Remove job' }))

    await waitFor(() => expect(router.state.location.pathname).toBe('/contributions'), LOAD_WAIT)
    expect(fake.deletes).toEqual([{ id: ID, reason: 'REMOVED_BY_CREATOR' }])
    const list = await screen.findByRole('list', { name: 'Your jobs' }, LOAD_WAIT)
    expect(within(list).queryByRole('link', { name: 'Job 1' })).not.toBeInTheDocument()
    // The deleted job's page was not asked for again, which would only have answered 404.
    expect(fake.detailRequests).toEqual([ID])
  })

  it('opens from the list, and "Back" returns to the list with its filter', async () => {
    const user = userEvent.setup()
    const { router } = open('/contributions?visibility=public')
    await user.click(await screen.findByRole('link', { name: 'Job 1' }, LOAD_WAIT))

    await user.click(await screen.findByRole('link', { name: 'Back to My contributions' }, LOAD_WAIT))
    await waitFor(() => expect(router.state.location.pathname + router.state.location.search).toBe('/contributions?visibility=public'))
  })

  it('goes to Edit and back to the job', async () => {
    const user = userEvent.setup()
    const { router } = open(`/jobs/${ID}`)
    await user.click(await screen.findByRole('link', { name: 'Edit Job 1' }, LOAD_WAIT))
    await user.click(await screen.findByRole('link', { name: 'Back to the job' }, LOAD_WAIT))
    await waitFor(() => expect(router.state.location.pathname).toBe(`/jobs/${ID}`))
  })
})

describe('backTarget', () => {
  it('knows My contributions, with its search and page', () => {
    expect(backTarget({ from: '/contributions?visibility=private&page=2' })).toEqual({
      to: '/contributions?visibility=private&page=2',
      label: 'Back to My contributions',
    })
  })

  it('still ignores any other place', () => {
    expect(backTarget({ from: '/contributionsx' }).to).toBe('/explore')
    expect(backTarget({ from: 'https://evil.example' }).to).toBe('/explore')
  })
})
