import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { describe, expect, it } from 'vitest'
import { meSignedIn } from '@/test/auth-handlers'
import { server } from '@/test/msw-server'
import { renderApp } from '@/test/render'
import { exploreFails, exploreRaw, exploreUnauthorized, fakeJobsServer, makeJob, makeJobs } from '@/test/jobs-handlers'

// A failed load is retried twice by the production policy (1 s, then 2 s), so the error appears after about 3 s.
const GIVE_UP_WAIT = { timeout: 6000 }
const SLOW_TEST_TIMEOUT = 15_000
const LOAD_WAIT = { timeout: 3000 }

const jobsList = () => screen.findByRole('list', { name: 'Jobs' }, LOAD_WAIT)
const rowTitles = () => within(screen.getByRole('list', { name: 'Jobs' })).getAllByRole('heading', { level: 2 }).map((h) => h.textContent)

function openExplore(path = '/explore', jobs = makeJobs(3)) {
  const fake = fakeJobsServer(jobs)
  server.use(meSignedIn(), ...fake.handlers)
  return { fake, ...renderApp(path) }
}

describe('Explore page: the list', () => {
  it('lists public jobs in the order the server sent them, with the facts of each', async () => {
    openExplore('/explore', [makeJob({ id: 'a'.repeat(24), title: 'Backend Engineer', company: 'Acme', location: 'Remote', employmentType: 'Full-time', skills: ['Node.js', 'MongoDB'] }), ...makeJobs(2)])
    await jobsList()

    expect(rowTitles()).toEqual(['Backend Engineer', 'Job 1', 'Job 2'])
    const first = screen.getAllByRole('listitem').find((item) => within(item).queryByText('Backend Engineer'))
    expect(first).toBeDefined()
    expect(within(first as HTMLElement).getByText('Acme')).toBeInTheDocument()
    expect(within(first as HTMLElement).getByText('Remote')).toBeInTheDocument()
    expect(within(first as HTMLElement).getByText('Full-time')).toBeInTheDocument()
    expect(within(first as HTMLElement).getByText('Node.js')).toBeInTheDocument()
    expect(within(first as HTMLElement).getByText('Jane Doe')).toBeInTheDocument()
    expect(within(first as HTMLElement).getByText('Posted 15 Dec 2026')).toBeInTheDocument()
  })

  it('links each job to its own page and says how many there are', async () => {
    openExplore()
    await jobsList()

    expect(screen.getByRole('link', { name: 'Job 2' })).toHaveAttribute('href', '/jobs/000000000000000000000002')
    expect(screen.getByRole('status')).toHaveTextContent('3 jobs')
  })

  it('shows the Explore item as the current page in the navigation', async () => {
    openExplore()
    await jobsList()

    expect(screen.getAllByRole('link', { name: 'Explore' }).some((link) => link.getAttribute('aria-current') === 'page')).toBe(true)
  })

  it('shows text that looks like HTML or a script as plain text', async () => {
    const evil = '<img src=x onerror=alert(1)><script>alert(2)</script>'
    openExplore('/explore', [makeJob({ title: evil, company: '<b>Corp</b>', location: '<i>Here</i>', skills: ['<u>skill</u>'], createdBy: { name: '<s>Mallory</s>', profilePicture: null } })])
    await jobsList()

    for (const text of [evil, '<b>Corp</b>', '<i>Here</i>', '<u>skill</u>', '<s>Mallory</s>']) {
      expect(screen.getByText(text)).toBeInTheDocument()
    }
    expect(document.querySelector('main img, main script, main b, main i, main u, main s')).toBeNull()
  })

  it('shows at most four skills and counts the rest', async () => {
    openExplore('/explore', [makeJob({ skills: ['One', 'Two', 'Three', 'Four', 'Five', 'Six'] })])
    await jobsList()

    expect(screen.getByText('Four')).toBeInTheDocument()
    expect(screen.queryByText('Five')).not.toBeInTheDocument()
    expect(screen.getByText('+2 more')).toBeInTheDocument()
  })

  it('copes with a job that has no creator, no place and no dates', async () => {
    openExplore('/explore', [makeJob({ createdBy: null, location: null, employmentType: null, closingDate: null, skills: [] })])
    await jobsList()

    expect(screen.getByText('Unknown contributor')).toBeInTheDocument()
  })

  it('marks a job whose closing date has passed', async () => {
    openExplore('/explore', [makeJob({ closingDate: '2020-01-31T00:00:00.000Z' })])
    await jobsList()

    expect(screen.getByText('Closed 31 Jan 2020')).toBeInTheDocument()
  })
})

describe('Explore page: search', () => {
  it('puts the search in the URL and asks the server for it once typing pauses', async () => {
    const user = userEvent.setup()
    const { fake, router } = openExplore('/explore', [makeJob({ title: 'Data Analyst', id: 'b'.repeat(24) }), ...makeJobs(2)])
    await jobsList()

    await user.type(screen.getByRole('searchbox', { name: 'Search jobs' }), 'data')

    await waitFor(() => expect(router.state.location.search).toBe('?q=data'), LOAD_WAIT)
    await waitFor(() => expect(rowTitles()).toEqual(['Data Analyst']), LOAD_WAIT)
    expect(fake.listRequests.at(-1)?.searchParams.get('q')).toBe('data')
    // One request for the word, not one per letter.
    expect(fake.listRequests.filter((url) => url.searchParams.has('q'))).toHaveLength(1)
  })

  it('searches at once on Enter', async () => {
    const user = userEvent.setup()
    const { router } = openExplore()
    await jobsList()

    await user.type(screen.getByRole('searchbox', { name: 'Search jobs' }), 'job 2{Enter}')

    expect(router.state.location.search).toBe('?q=job+2')
  })

  it('sends the search trimmed and goes back to page 1', async () => {
    const user = userEvent.setup()
    const { fake, router } = openExplore('/explore?page=2', makeJobs(45))
    await jobsList()

    await user.type(screen.getByRole('searchbox', { name: 'Search jobs' }), '  job 1  {Enter}')

    expect(router.state.location.search).toBe('?q=job+1')
    await waitFor(() => expect(fake.listRequests.at(-1)?.searchParams.get('q')).toBe('job 1'), LOAD_WAIT)
    expect(fake.listRequests.at(-1)?.searchParams.get('page')).toBe('1')
  })

  it('does not search for blanks', async () => {
    const user = userEvent.setup()
    const { router } = openExplore()
    await jobsList()

    await user.type(screen.getByRole('searchbox', { name: 'Search jobs' }), '   {Enter}')

    expect(router.state.location.search).toBe('')
  })

  it('limits the text to 100 characters', async () => {
    openExplore()
    await jobsList()

    expect(screen.getByRole('searchbox', { name: 'Search jobs' })).toHaveAttribute('maxlength', '100')
  })

  it('reads the search from the URL and shows it in the box', async () => {
    const { fake } = openExplore('/explore?q=job%203')
    await jobsList()

    expect(screen.getByRole('searchbox', { name: 'Search jobs' })).toHaveValue('job 3')
    expect(fake.listRequests[0]?.searchParams.get('q')).toBe('job 3')
    expect(rowTitles()).toEqual(['Job 3'])
    expect(screen.getByRole('status')).toHaveTextContent('1 job matching “job 3”')
  })

  it('says that only the first five words count once there are more', async () => {
    const user = userEvent.setup()
    openExplore()
    await jobsList()
    const box = screen.getByRole('searchbox', { name: 'Search jobs' })

    await user.type(box, 'one two three four five')
    expect(screen.queryByText(/Only the first 5 words/)).not.toBeInTheDocument()

    await user.type(box, ' six')
    expect(screen.getByText(/Only the first 5 words/)).toBeInTheDocument()
  })

  it('clears the search with the clear button', async () => {
    const user = userEvent.setup()
    const { router } = openExplore('/explore?q=job%203')
    await jobsList()

    await user.click(screen.getByRole('button', { name: 'Clear the search box' }))

    expect(router.state.location.search).toBe('')
    expect(screen.getByRole('searchbox', { name: 'Search jobs' })).toHaveValue('')
    await waitFor(() => expect(rowTitles()).toHaveLength(3), LOAD_WAIT)
  })

  it('follows the back button: the box shows the earlier search again', async () => {
    const user = userEvent.setup()
    const { router } = openExplore('/explore?q=job%201')
    await jobsList()
    await user.clear(screen.getByRole('searchbox', { name: 'Search jobs' }))
    await user.type(screen.getByRole('searchbox', { name: 'Search jobs' }), 'job 2{Enter}')
    await waitFor(() => expect(rowTitles()).toEqual(['Job 2']), LOAD_WAIT)

    await router.navigate('/explore?q=job%201')

    await waitFor(() => expect(screen.getByRole('searchbox', { name: 'Search jobs' })).toHaveValue('job 1'), LOAD_WAIT)
  })

  it('says nothing matched, repeats the search as text and offers to clear it', async () => {
    const user = userEvent.setup()
    const { router } = openExplore('/explore?q=%3Cb%3Enothing')
    expect(await screen.findByRole('heading', { name: 'No jobs match your search' }, LOAD_WAIT)).toBeInTheDocument()
    expect(screen.getByText(/Nothing matched “<b>nothing”/)).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Clear search' }))

    expect(router.state.location.search).toBe('')
  })
})

describe('Explore page: pages', () => {
  it('goes to the next page, puts it in the URL and asks the server for it', async () => {
    const user = userEvent.setup()
    const { fake, router } = openExplore('/explore', makeJobs(45))
    await jobsList()
    expect(screen.getByText('Page 1 of 3')).toBeInTheDocument()
    expect(rowTitles()).toHaveLength(20)

    await user.click(screen.getByRole('button', { name: /Next/ }))

    await waitFor(() => expect(router.state.location.search).toBe('?page=2'))
    await waitFor(() => expect(rowTitles()[0]).toBe('Job 21'), LOAD_WAIT)
    expect(fake.listRequests.at(-1)?.searchParams.get('page')).toBe('2')
    expect(screen.getByText('Page 2 of 3')).toBeInTheDocument()
  })

  it('keeps the search when changing page', async () => {
    const user = userEvent.setup()
    const { router } = openExplore('/explore?q=job', makeJobs(45))
    await jobsList()

    await user.click(screen.getByRole('button', { name: /Next/ }))

    await waitFor(() => expect(router.state.location.search).toBe('?q=job&page=2'))
  })

  it('opens the page named in the URL', async () => {
    openExplore('/explore?page=3', makeJobs(45))
    await jobsList()

    expect(rowTitles()).toEqual(['Job 41', 'Job 42', 'Job 43', 'Job 44', 'Job 45'])
    expect(screen.getByText('Page 3 of 3')).toBeInTheDocument()
  })

  it.each(['abc', '0', '-2', '1.5', ''])('treats ?page=%s as page 1', async (value) => {
    const { fake } = openExplore(`/explore?page=${value}`, makeJobs(45))
    await jobsList()

    expect(fake.listRequests[0]?.searchParams.get('page')).toBe('1')
  })

  it('shows no pagination when everything fits one page', async () => {
    openExplore()
    await jobsList()

    expect(screen.queryByRole('navigation', { name: 'Pagination' })).not.toBeInTheDocument()
  })

  it('offers the first page when the page number is past the end', async () => {
    const user = userEvent.setup()
    const { router } = openExplore('/explore?page=9', makeJobs(45))
    expect(await screen.findByRole('heading', { name: 'No jobs on this page' }, LOAD_WAIT)).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Go to first page' }))

    await waitFor(() => expect(router.state.location.search).toBe(''))
    await jobsList()
  })
})

describe('Explore page: empty, loading and failing', () => {
  it('says there are no public jobs yet', async () => {
    openExplore('/explore', [])

    expect(await screen.findByRole('heading', { name: 'No public jobs yet' }, LOAD_WAIT)).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Clear search' })).not.toBeInTheDocument()
  })

  it('announces loading while the first page is on its way', async () => {
    let release: () => void = () => undefined
    const gate = new Promise<void>((resolve) => {
      release = resolve
    })
    const fake = fakeJobsServer(makeJobs(2))
    server.use(
      meSignedIn(),
      http.get('*/api/jobs', async () => {
        await gate
        return HttpResponse.json({ success: true, data: { jobs: [], pagination: { page: 1, limit: 20, total: 0, totalPages: 0 } } })
      }),
      ...fake.handlers,
    )
    renderApp('/explore')

    expect(await screen.findByText('Loading jobs…', {}, LOAD_WAIT)).toBeInTheDocument()
    expect(screen.queryByRole('list', { name: 'Jobs' })).not.toBeInTheDocument()
    release()
    expect(await screen.findByRole('heading', { name: 'No public jobs yet' }, LOAD_WAIT)).toBeInTheDocument()
  })

  it(
    'shows an error with a retry that loads the list',
    async () => {
      const user = userEvent.setup()
      const fake = fakeJobsServer(makeJobs(2))
      server.use(meSignedIn(), exploreFails(), ...fake.handlers)
      renderApp('/explore')
      expect(await screen.findByRole('alert', {}, GIVE_UP_WAIT)).toHaveTextContent("Couldn't load jobs")

      server.resetHandlers(meSignedIn(), ...fake.handlers)
      await user.click(screen.getByRole('button', { name: 'Try again' }))

      await jobsList()
      expect(rowTitles()).toEqual(['Job 1', 'Job 2'])
    },
    SLOW_TEST_TIMEOUT,
  )

  it(
    'shows an error, not a crash, when the server sends an answer of the wrong shape',
    async () => {
      server.use(meSignedIn(), exploreRaw({ jobs: [{ id: 7, title: null }], pagination: {} }))
      renderApp('/explore')

      const alert = await screen.findByRole('alert', {}, GIVE_UP_WAIT)
      expect(alert).toHaveTextContent("Couldn't load jobs")
      expect(alert).toHaveTextContent('could not read')
    },
    SLOW_TEST_TIMEOUT,
  )

  it('signs the user out when the server says the session is gone', async () => {
    server.use(meSignedIn(), exploreUnauthorized())
    const { router } = renderApp('/explore')

    await waitFor(() => expect(router.state.location.pathname).toBe('/login'), LOAD_WAIT)
  })
})
