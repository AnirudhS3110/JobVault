import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { describe, expect, it } from 'vitest'
import { fakeContributionsServer, makeOwnedJobs } from '@/test/contributions-handlers'
import { meSignedIn, unauthorizedEnvelope } from '@/test/auth-handlers'
import { serverErrorEnvelope } from '@/test/jobs-handlers'
import { server } from '@/test/msw-server'
import { renderApp } from '@/test/render'

const LOAD_WAIT = { timeout: 3000 }
const mixed = (count: number) => makeOwnedJobs(count, (index) => (index % 2 === 0 ? 'PUBLIC' : 'PRIVATE'))

function open(path = '/contributions', owned = mixed(5)) {
  const fake = fakeContributionsServer(owned)
  server.use(meSignedIn(), ...fake.handlers)
  return { fake, ...renderApp(path) }
}

const list = () => screen.findByRole('list', { name: 'Your jobs' }, LOAD_WAIT)
const titles = async () => within(await list()).getAllByRole('heading', { level: 2 }).map((heading) => heading.textContent)
/** The rows of the list (not the skill chips and facts inside them, which are list items too). */
const rows = async () => Array.from((await list()).children).map((row) => within(row as HTMLElement))
const lastRequest = (fake: ReturnType<typeof open>['fake']) => fake.mineRequests[fake.mineRequests.length - 1]

describe('My contributions: the list', () => {
  it('lists the person’s own jobs, newest first, each with its visibility and its actions', async () => {
    open()
    expect(await screen.findByRole('heading', { level: 1, name: 'My contributions' }, LOAD_WAIT)).toBeInTheDocument()

    expect(await titles()).toEqual(['Job 1', 'Job 2', 'Job 3', 'Job 4', 'Job 5'])
    const [first, second] = await rows()
    if (!first || !second) throw new Error('expected two rows')
    expect(first.getByText('Public')).toBeInTheDocument()
    expect(first.getByRole('link', { name: 'Edit Job 1' })).toHaveAttribute('href', expect.stringMatching(/\/contributions\/0{23}1\/edit$/))
    expect(first.getByRole('button', { name: 'Make private: Job 1' })).toBeInTheDocument()
    expect(first.getByRole('button', { name: 'More actions for Job 1' })).toBeInTheDocument()
    expect(second.getByText('Private')).toBeInTheDocument()
    expect(second.getByRole('button', { name: 'Make public: Job 2' })).toBeInTheDocument()
  })

  it('names the visibility buttons so that the name contains the words on them (WCAG 2.5.3: speaking the label must reach the button)', async () => {
    open()
    const [first, second] = await rows()
    if (!first || !second) throw new Error('expected two rows')

    expect(first.getByRole('button', { name: /Make private/ })).toHaveTextContent('Make private')
    expect(second.getByRole('button', { name: /Make public/ })).toHaveTextContent('Make public')
    // The job still follows the words, so the buttons of two rows do not share one name.
    expect(first.getByRole('button', { name: 'Make private: Job 1' })).toBeInTheDocument()
    expect(second.getByRole('button', { name: 'Make public: Job 2' })).toBeInTheDocument()
  })

  it('opens the job on its own page from the title', async () => {
    open()
    const link = within(await list()).getByRole('link', { name: 'Job 3' })
    expect(link).toHaveAttribute('href', '/jobs/000000000000000000000003')
  })

  it('says how many jobs there are', async () => {
    open()
    await list()
    expect(screen.getByRole('status')).toHaveTextContent('5 jobs')
  })

  it('shows every string as text', async () => {
    open('/contributions', [{ ...makeOwnedJobs(1)[0]!, title: '<img src=x onerror=alert(1)>', company: '<b>Acme</b>' }])
    expect(await screen.findByText('<img src=x onerror=alert(1)>', {}, LOAD_WAIT)).toBeInTheDocument()
    expect(screen.getByText('<b>Acme</b>')).toBeInTheDocument()
    expect(document.querySelector('main img, main b')).toBeNull()
  })

  describe('the visibility filter', () => {
    it('asks the server for one visibility and keeps the choice in the URL', async () => {
      const user = userEvent.setup()
      const { fake, router } = open()
      await list()
      expect(lastRequest(fake)?.searchParams.get('visibility')).toBeNull()

      await user.click(screen.getByRole('radio', { name: 'Private' }))

      await waitFor(() => expect(router.state.location.search).toBe('?visibility=private'))
      await waitFor(() => expect(lastRequest(fake)?.searchParams.get('visibility')).toBe('PRIVATE'), LOAD_WAIT)
      await waitFor(async () => expect(await titles()).toEqual(['Job 2', 'Job 4']), LOAD_WAIT)
      expect(screen.getByRole('status')).toHaveTextContent('2 private jobs')
    })

    it('goes back to all jobs and clears the URL', async () => {
      const user = userEvent.setup()
      const { router } = open('/contributions?visibility=public')
      await waitFor(async () => expect(await titles()).toEqual(['Job 1', 'Job 3', 'Job 5']), LOAD_WAIT)
      expect(screen.getByRole('radio', { name: 'Public' })).toBeChecked()

      await user.click(screen.getByRole('radio', { name: 'All' }))
      await waitFor(() => expect(router.state.location.search).toBe(''))
      await waitFor(async () => expect(await titles()).toHaveLength(5), LOAD_WAIT)
    })

    it('returns to page 1 when the filter changes', async () => {
      const user = userEvent.setup()
      const { router } = open('/contributions?page=2', makeOwnedJobs(25))
      await screen.findByRole('list', { name: 'Your jobs' }, LOAD_WAIT)

      await user.click(screen.getByRole('radio', { name: 'Public' }))
      await waitFor(() => expect(router.state.location.search).toBe('?visibility=public'))
    })

    it('ignores a filter or page in the URL that makes no sense', async () => {
      const { fake } = open('/contributions?visibility=everyone&page=abc')
      await list()
      expect(fake.mineRequests[0]?.searchParams.get('visibility')).toBeNull()
      expect(fake.mineRequests[0]?.searchParams.get('page')).toBe('1')
      expect(screen.getByRole('radio', { name: 'All' })).toBeChecked()
    })
  })

  describe('search and pages', () => {
    it('searches the person’s own jobs and keeps the text in the URL', async () => {
      const user = userEvent.setup()
      const { fake, router } = open('/contributions', mixed(12))
      await list()

      await user.type(screen.getByRole('searchbox', { name: 'Search jobs' }), 'job 11{Enter}')

      await waitFor(() => expect(router.state.location.search).toBe('?q=job+11'))
      await waitFor(() => expect(lastRequest(fake)?.searchParams.get('q')).toBe('job 11'), LOAD_WAIT)
      await waitFor(async () => expect(await titles()).toEqual(['Job 11']), LOAD_WAIT)
      expect(screen.getByRole('status')).toHaveTextContent('1 job matching “job 11”')
    })

    it('keeps the filter when searching, and the search when filtering', async () => {
      const user = userEvent.setup()
      const { router } = open('/contributions?visibility=private', mixed(12))
      await list()
      await user.type(screen.getByRole('searchbox', { name: 'Search jobs' }), 'job{Enter}')
      await waitFor(() => expect(router.state.location.search).toBe('?q=job&visibility=private'))
    })

    it('moves between pages and keeps the search and filter', async () => {
      const user = userEvent.setup()
      const { fake, router } = open('/contributions?visibility=public', makeOwnedJobs(45))
      await list()
      expect(screen.getByText('Page 1 of 3')).toBeInTheDocument()

      await user.click(screen.getByRole('button', { name: 'Next' }))
      await waitFor(() => expect(router.state.location.search).toBe('?visibility=public&page=2'))
      await waitFor(() => expect(lastRequest(fake)?.searchParams.get('page')).toBe('2'), LOAD_WAIT)
      expect(await screen.findByText('Page 2 of 3', {}, LOAD_WAIT)).toBeInTheDocument()
      expect((await titles())[0]).toBe('Job 21')
    })
  })

  describe('empty and error states', () => {
    it('invites the person to add a job when they have added nothing', async () => {
      open('/contributions', [])
      expect(await screen.findByRole('heading', { name: "You haven't added any jobs yet" }, LOAD_WAIT)).toBeInTheDocument()
      expect(screen.getByRole('link', { name: 'Add a job' })).toHaveAttribute('href', '/jobs/new')
    })

    it('says there are no private jobs, and offers all jobs', async () => {
      const user = userEvent.setup()
      const { router } = open('/contributions?visibility=private', makeOwnedJobs(3))
      expect(await screen.findByRole('heading', { name: 'No private jobs' }, LOAD_WAIT)).toBeInTheDocument()

      await user.click(screen.getByRole('button', { name: 'Show all jobs' }))
      await waitFor(() => expect(router.state.location.search).toBe(''))
      expect(await titles()).toHaveLength(3)
    })

    it('says there are no public jobs', async () => {
      open('/contributions?visibility=public', makeOwnedJobs(3, () => 'PRIVATE'))
      expect(await screen.findByRole('heading', { name: 'No public jobs' }, LOAD_WAIT)).toBeInTheDocument()
    })

    it('repeats a search that matched nothing as text, and clears it', async () => {
      const user = userEvent.setup()
      const { router } = open('/contributions?q=%3Cb%3Enothing', mixed(3))
      expect(await screen.findByRole('heading', { name: 'No jobs match your search' }, LOAD_WAIT)).toBeInTheDocument()
      expect(screen.getByText(/Nothing matched “<b>nothing”/)).toBeInTheDocument()

      await user.click(screen.getByRole('button', { name: 'Clear search' }))
      await waitFor(() => expect(router.state.location.search).toBe(''))
    })

    it('handles a page past the end', async () => {
      const user = userEvent.setup()
      open('/contributions?page=9', mixed(3))
      expect(await screen.findByRole('heading', { name: 'No jobs on this page' }, LOAD_WAIT)).toBeInTheDocument()
      await user.click(screen.getByRole('button', { name: 'Go to first page' }))
      expect(await titles()).toHaveLength(3)
    })

    it('shows an error with a retry that works', async () => {
      const user = userEvent.setup()
      const { fake } = open()
      let failing = true
      server.use(
        http.get('*/api/jobs/mine', ({ request }) => {
          if (failing) return serverErrorEnvelope()
          const url = new URL(request.url)
          fake.mineRequests.push(url)
          return HttpResponse.json({ success: true, data: { jobs: [], pagination: { page: 1, limit: 20, total: 0, totalPages: 0 } } })
        }),
      )
      expect(await screen.findByRole('alert', {}, { timeout: 8000 })).toHaveTextContent("Couldn't load your jobs")

      failing = false
      await user.click(screen.getByRole('button', { name: 'Try again' }))
      expect(await screen.findByRole('heading', { name: "You haven't added any jobs yet" }, LOAD_WAIT)).toBeInTheDocument()
    }, 15000)

    it('leaves a 401 to the global handler, which ends the session', async () => {
      open()
      server.use(http.get('*/api/jobs/mine', () => unauthorizedEnvelope()))
      expect(await screen.findByRole('link', { name: /Continue with Google/ }, { timeout: 8000 })).toBeInTheDocument()
    }, 15000)
  })
})
