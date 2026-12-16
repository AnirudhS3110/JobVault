import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { toast } from 'sonner'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { meSignedIn } from '@/test/auth-handlers'
import { fakeJobsServer, makeJobs } from '@/test/jobs-handlers'
import { server } from '@/test/msw-server'
import { renderApp } from '@/test/render'
import { appId, track } from '@/test/tracker-fixtures'
import { rowOf, titlesIn } from '@/test/tracker-table-helpers'

const LOAD_WAIT = { timeout: 3000 }
// The ring lasts 2 s (LANDED_MS), so a test that waits for it to go waits a little longer than that.
const RING_GONE = { timeout: 4500 }

beforeEach(() => {
  vi.spyOn(toast, 'success')
  vi.spyOn(toast, 'error')
})
afterEach(() => {
  vi.restoreAllMocks()
})

const landedCards = () => [...document.querySelectorAll('tr[data-landed]')].map((row) => within(row as HTMLElement).getByRole('rowheader').textContent)

/** Job 1 and Job 2 are Saved, Job 3 is Applied. */
function openTracker() {
  const jobs = makeJobs(3)
  const fake = fakeJobsServer(jobs)
  track(fake, jobs[0]!, 'SAVED', { id: appId(1) })
  track(fake, jobs[1]!, 'SAVED', { id: appId(2) })
  track(fake, jobs[2]!, 'APPLIED', { id: appId(3) })
  server.use(meSignedIn(), ...fake.handlers)
  const view = renderApp('/tracker')
  return { fake, jobs, ...view }
}

async function loaded() {
  await waitFor(() => expect(titlesIn('Saved')).toHaveLength(2), LOAD_WAIT)
}

async function moveWithMenu(user: ReturnType<typeof userEvent.setup>, title: string, status: string) {
  await user.click(screen.getByRole('button', { name: `Change status of ${title}` }))
  await user.click(await screen.findByRole('menuitemradio', { name: status }))
}

describe('the row that has just changed status', () => {
  it('has a ring once the server has saved the change, and it goes away by itself', async () => {
    const user = userEvent.setup()
    openTracker()
    await loaded()
    expect(landedCards()).toEqual([])

    await moveWithMenu(user, 'Job 1', 'Interview')

    await waitFor(() => expect(landedCards()).toEqual(['Job 1']), LOAD_WAIT)
    expect(titlesIn('Interview')).toEqual(['Job 1'])
    expect(rowOf('Job 1').querySelector('[data-status]')).toHaveAttribute('data-status', 'INTERVIEW')
    await waitFor(() => expect(landedCards()).toEqual([]), RING_GONE)
  }, 15_000)

  it('is not shown while the server has not answered, so a refused move never gets one', async () => {
    const user = userEvent.setup()
    const { fake } = openTracker()
    await loaded()
    let release: () => void = () => undefined
    fake.hooks.beforePatch = () =>
      new Promise<void>((resolve) => {
        release = resolve
      })

    await moveWithMenu(user, 'Job 1', 'Offer')
    await waitFor(() => expect(titlesIn('Offer')).toEqual(['Job 1']), LOAD_WAIT)
    expect(landedCards()).toEqual([])

    release()
    await waitFor(() => expect(landedCards()).toEqual(['Job 1']), LOAD_WAIT)
  })

  it('never appears when the server refuses the change and the row goes back', async () => {
    const user = userEvent.setup()
    const { fake } = openTracker()
    await loaded()
    fake.refusePatch.add(appId(1))

    await moveWithMenu(user, 'Job 1', 'Offer')

    await waitFor(() => expect(toast.error).toHaveBeenCalled(), LOAD_WAIT)
    await waitFor(() => expect(titlesIn('Saved')).toContain('Job 1'), LOAD_WAIT)
    expect(landedCards()).toEqual([])
  })

  it('moves to the next card when another one is moved, so only one has it', async () => {
    const user = userEvent.setup()
    openTracker()
    await loaded()

    await moveWithMenu(user, 'Job 1', 'Interview')
    await waitFor(() => expect(landedCards()).toEqual(['Job 1']), LOAD_WAIT)
    await moveWithMenu(user, 'Job 2', 'Offer')

    await waitFor(() => expect(landedCards()).toEqual(['Job 2']), LOAD_WAIT)
  })

  it('is drawn in the colour of the status the row landed in', async () => {
    const user = userEvent.setup()
    openTracker()
    await loaded()

    await moveWithMenu(user, 'Job 1', 'Interview')

    await waitFor(() => expect(landedCards()).toEqual(['Job 1']), LOAD_WAIT)
    expect(rowOf('Job 1').className).toContain('outline-status-interview-foot')
  })
})
