import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it } from 'vitest'
import { meSignedIn } from '@/test/auth-handlers'
import { dashboardOk } from '@/test/dashboard-handlers'
import { server } from '@/test/msw-server'
import { renderApp } from '@/test/render'

// The signed-in landing page is the dashboard, which asks for its numbers (unhandled requests fail the test).
beforeEach(() => {
  server.use(dashboardOk())
})

describe('application routes', () => {
  it('renders the dashboard inside the main landmark', async () => {
    server.use(meSignedIn())
    renderApp('/')

    const heading = await screen.findByRole('heading', { level: 1, name: 'Dashboard' })
    expect(screen.getByRole('main')).toContainElement(heading)
  })

  it('offers a skip link that targets the main landmark', async () => {
    server.use(meSignedIn())
    renderApp('/')

    await screen.findByRole('heading', { level: 1, name: 'Dashboard' })
    const skipLink = screen.getByRole('link', { name: 'Skip to main content' })
    expect(skipLink).toHaveAttribute('href', '#main-content')
    expect(screen.getByRole('main')).toHaveAttribute('id', 'main-content')
  })

  it('shows the not-found page for an unknown path and links back home', async () => {
    server.use(meSignedIn())
    const { router } = renderApp('/no/such/page')

    expect(await screen.findByRole('heading', { level: 1, name: 'Page not found' })).toBeInTheDocument()
    await userEvent.click(screen.getByRole('link', { name: 'Back to home' }))

    expect(router.state.location.pathname).toBe('/')
    expect(await screen.findByRole('heading', { level: 1, name: 'Dashboard' })).toBeInTheDocument()
  })
})
