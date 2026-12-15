import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { meSignedIn } from '@/test/auth-handlers'
import { server } from '@/test/msw-server'
import { renderApp } from '@/test/render'

describe('application routes', () => {
  it('renders the home page inside the main landmark', async () => {
    server.use(meSignedIn())
    renderApp('/')

    const heading = await screen.findByRole('heading', { level: 1, name: 'Welcome, Jane' })
    expect(screen.getByRole('main')).toContainElement(heading)
  })

  it('offers a skip link that targets the main landmark', async () => {
    server.use(meSignedIn())
    renderApp('/')

    await screen.findByRole('heading', { level: 1, name: 'Welcome, Jane' })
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
    expect(await screen.findByRole('heading', { level: 1, name: 'Welcome, Jane' })).toBeInTheDocument()
  })
})
