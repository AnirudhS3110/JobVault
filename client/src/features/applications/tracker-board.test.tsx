import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { describe, expect, it } from 'vitest'
import { meSignedIn } from '@/test/auth-handlers'
import { fakeJobsServer, makeJob, makeJobs } from '@/test/jobs-handlers'
import { server } from '@/test/msw-server'
import { renderApp } from '@/test/render'
import { appId, track } from '@/test/tracker-fixtures'
import { APPLICATION_STATUSES } from '@/types/application-status'

const LOAD_WAIT = { timeout: 3000 }
// A failed load is retried twice with a growing pause before the error shows.
const ERROR_WAIT = { timeout: 8000 }

const lane = (label: string) => screen.getByRole('region', { name: `${label} jobs` })
const findLane = (label: string) => screen.findByRole('region', { name: `${label} jobs` }, LOAD_WAIT)
const cardsIn = (label: string) => within(lane(label)).queryAllByRole('listitem')
const titlesIn = (label: string) => cardsIn(label).map((card) => within(card).getByRole('heading', { level: 3 }).textContent)

function openTracker(setup: (fake: ReturnType<typeof fakeJobsServer>) => void = () => undefined, jobs = makeJobs(4), path = '/tracker') {
  const fake = fakeJobsServer(jobs)
  setup(fake)
  server.use(meSignedIn(), ...fake.handlers)
  return { fake, jobs, ...renderApp(path) }
}

describe('tracker board', () => {
  it('draws the seven lanes in pipeline order, inside one scrollable region', async () => {
    openTracker()

    const board = await screen.findByRole('region', { name: 'Tracker board' }, LOAD_WAIT)
    expect(board).toHaveAttribute('tabindex', '0')
    const lanes = [...board.querySelectorAll('[data-lane]')].map((element) => element.getAttribute('data-lane'))
    expect(lanes).toEqual([...APPLICATION_STATUSES])
  })

  it('titles each lane with a level 2 heading, so the card titles (level 3) do not skip a level under the page heading', async () => {
    openTracker((fake) => track(fake, makeJobs(1)[0]!, 'APPLIED'))

    const board = await screen.findByRole('region', { name: 'Tracker board' }, LOAD_WAIT)
    const headings = within(board).getAllByRole('heading', { level: 2 })
    expect(headings.map((heading) => heading.textContent)).toEqual(['Saved', 'Applied', 'Assessment', 'Interview', 'Offer', 'Rejected', 'Withdrawn'])
    // The heading belongs to its own lane.
    expect(headings.map((heading) => heading.closest('[data-lane]')?.getAttribute('data-lane'))).toEqual([...APPLICATION_STATUSES])
  })

  it('puts each record in the lane of its status, newest status change first', async () => {
    const { jobs } = openTracker((fake) => {
      const [a, b, c, d] = makeJobs(4)
      track(fake, a!, 'SAVED', { statusUpdatedAt: '2026-12-10T10:00:00.000Z' })
      track(fake, b!, 'SAVED', { statusUpdatedAt: '2026-12-12T10:00:00.000Z' })
      track(fake, c!, 'INTERVIEW')
      track(fake, d!, 'REJECTED')
    })

    await waitFor(() => expect(titlesIn('Saved')).toEqual(['Job 2', 'Job 1']), LOAD_WAIT)
    expect(titlesIn('Interview')).toEqual(['Job 3'])
    expect(titlesIn('Rejected')).toEqual(['Job 4'])
    expect(titlesIn('Applied')).toEqual([])
    expect(within(lane('Applied')).getByText('None')).toBeInTheDocument()
    expect(jobs).toHaveLength(4)
  })

  it('asks the server for one status at a time, 100 per page', async () => {
    const { fake } = openTracker((fake) => track(fake, makeJob(), 'APPLIED'), [makeJob()])

    await waitFor(() => expect(fake.applicationRequests).toHaveLength(7), LOAD_WAIT)
    const params = fake.applicationRequests.map((url) => [url.searchParams.get('status'), url.searchParams.get('page'), url.searchParams.get('limit')])
    expect(params.map(([status]) => status).sort()).toEqual([...APPLICATION_STATUSES].sort())
    expect(params.every(([, page, limit]) => page === '1' && limit === '100')).toBe(true)
  })

  it('shows the job, the company, the start of the notes and the dates on a card', async () => {
    const job = makeJob({ title: 'Backend Engineer', company: 'Acme' })
    openTracker((fake) => {
      track(fake, job, 'APPLIED', {
        notes: 'Sent CV to Sam',
        savedAt: '2026-12-01T10:00:00.000Z',
        appliedAt: '2026-12-03T00:00:00.000Z',
      })
    }, [job])

    const card = (await within(await findLane('Applied')).findByRole('listitem', {}, LOAD_WAIT))
    expect(within(card).getByRole('link', { name: 'Backend Engineer' })).toHaveAttribute('href', expect.stringContaining('?application='))
    expect(within(card).getByText('Acme')).toBeInTheDocument()
    expect(within(card).getByText('Sent CV to Sam')).toBeInTheDocument()
    expect(within(card).getByText('Saved 1 Dec 2026')).toBeInTheDocument()
    expect(within(card).getByText('Applied 3 Dec 2026')).toBeInTheDocument()
  })

  it('shows text from people as text, never as markup', async () => {
    const job = makeJob({ title: '<img src=x onerror=alert(1)>Dev', company: '<b>Evil</b>' })
    openTracker((fake) => {
      track(fake, job, 'SAVED', { notes: '<script>alert(1)</script>' })
    }, [job])

    const card = (await within(await findLane('Saved')).findByRole('listitem', {}, LOAD_WAIT))
    expect(within(card).getByText('<img src=x onerror=alert(1)>Dev')).toBeInTheDocument()
    expect(within(card).getByText('<b>Evil</b>')).toBeInTheDocument()
    expect(card.querySelector('img, b, script')).toBeNull()
  })

  it('says what the poster did to a job instead of showing it, and keeps the person\'s notes', async () => {
    const jobs = makeJobs(3)
    openTracker((fake) => {
      track(fake, jobs[0]!, 'APPLIED', { notes: 'Call Sam on Monday' })
      track(fake, jobs[1]!, 'APPLIED', { notes: 'Second one' })
      track(fake, jobs[2]!, 'APPLIED')
      fake.unavailable.set(jobs[0]!.id, { state: 'HIDDEN_BY_POSTER', reason: null })
      fake.unavailable.set(jobs[1]!.id, { state: 'REMOVED', reason: 'FAKE_OR_MISLEADING' })
      fake.unavailable.set(jobs[2]!.id, { state: 'REMOVED', reason: 'REMOVED_BY_CREATOR' })
    }, jobs)

    await waitFor(() => expect(cardsIn('Applied')).toHaveLength(3), LOAD_WAIT)
    const applied = within(lane('Applied'))
    expect(applied.getByText('Job posting hidden by the poster')).toBeInTheDocument()
    expect(applied.getByText('The poster marked this posting as fake or misleading')).toBeInTheDocument()
    expect(applied.getByText('Removed by the poster')).toBeInTheDocument()
    expect(applied.getByText('Call Sam on Monday')).toBeInTheDocument()
    // Nothing about the job itself: not its title, not its company.
    expect(applied.queryByText(/Job \d/)).not.toBeInTheDocument()
    expect(applied.queryByText(/Company \d/)).not.toBeInTheDocument()
  })

  it('shows the empty state with a way to Explore when every lane is empty', async () => {
    openTracker(undefined, [makeJob()])

    expect(await screen.findByRole('heading', { name: 'Nothing in your tracker yet' }, LOAD_WAIT)).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Explore jobs' })).toHaveAttribute('href', '/explore')
    expect(screen.queryByRole('region', { name: 'Tracker board' })).not.toBeInTheDocument()
  })

  it('keeps the other lanes when one lane fails, and retries only that lane', async () => {
    const user = userEvent.setup()
    let failing = true
    openTracker((fake) => {
      track(fake, makeJob(), 'SAVED')
    }, [makeJob()])
    server.use(
      http.get('*/api/applications', ({ request }) => {
        if (failing && new URL(request.url).searchParams.get('status') === 'OFFER') {
          return HttpResponse.json({ success: false, error: { code: 'INTERNAL_SERVER_ERROR', message: 'Something went wrong' } }, { status: 500 })
        }
        return undefined
      }),
    )

    const offer = await within(await screen.findByRole('region', { name: 'Offer jobs' }, LOAD_WAIT)).findByRole('alert', {}, ERROR_WAIT)
    expect(within(offer).getByText("Couldn't load this lane")).toBeInTheDocument()
    expect(await within(lane('Saved')).findByRole('listitem', {}, LOAD_WAIT)).toBeInTheDocument()

    failing = false
    await user.click(within(offer).getByRole('button', { name: 'Try again' }))
    await waitFor(() => expect(within(lane('Offer')).queryByRole('alert')).not.toBeInTheDocument(), LOAD_WAIT)
    expect(within(lane('Offer')).getByText('None')).toBeInTheDocument()
  }, 20_000)

  it('loads a lane of more than 100 cards 100 at a time', async () => {
    const user = userEvent.setup()
    const jobs = makeJobs(101)
    const { fake } = openTracker((fake) => jobs.forEach((job, index) => track(fake, job, 'SAVED', { id: appId(1000 + index) })), jobs)

    await waitFor(() => expect(cardsIn('Saved')).toHaveLength(100), LOAD_WAIT)
    expect(within(lane('Saved')).getByText('100 of 101')).toBeInTheDocument()
    const more = within(lane('Saved')).getByRole('button', { name: 'Show 1 more (1 left)' })

    await user.click(more)

    await waitFor(() => expect(cardsIn('Saved')).toHaveLength(101), LOAD_WAIT)
    expect(within(lane('Saved')).queryByRole('button', { name: /Show/ })).not.toBeInTheDocument()
    const pages = fake.applicationRequests.filter((url) => url.searchParams.get('status') === 'SAVED').map((url) => url.searchParams.get('page'))
    expect(pages).toContain('2')
  }, 20_000)
})
