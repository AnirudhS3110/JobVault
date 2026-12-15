import { act, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { THEME_STORAGE_KEY } from '@/lib/theme'
import { meSignedIn, meSignedOut } from '@/test/auth-handlers'
import { setViewport } from '@/test/browser-stubs'
import { server } from '@/test/msw-server'
import { renderApp } from '@/test/render'

const PHONE = 390
const TABLET = 820
const DESKTOP = 1440

const welcome = () => screen.findByRole('heading', { level: 1, name: 'Welcome, Jane' })
const openNavigation = () => screen.getByRole('button', { name: 'Open navigation' })
const userMenuButton = () => screen.getByRole('button', { name: /Jane Doe/ })

describe('desktop shell', () => {
  it('shows one navigation with Home as the current page, and no menu button', async () => {
    setViewport(DESKTOP)
    server.use(meSignedIn())
    renderApp('/')
    await welcome()

    const nav = screen.getByRole('navigation', { name: 'Main' })
    expect(screen.getAllByRole('navigation')).toHaveLength(1)
    expect(within(nav).getByRole('link', { name: 'Home' })).toHaveAttribute('aria-current', 'page')
    expect(screen.queryByRole('button', { name: 'Open navigation' })).not.toBeInTheDocument()
  })

  it('lists only routes that exist', async () => {
    setViewport(DESKTOP)
    server.use(meSignedIn())
    renderApp('/')
    await welcome()

    const links = within(screen.getByRole('navigation', { name: 'Main' })).getAllByRole('link')
    expect(links.map((link) => link.getAttribute('href'))).toEqual(['/'])
  })

  it('has one main landmark, the skip link, and the user in the menu button', async () => {
    setViewport(DESKTOP)
    server.use(meSignedIn())
    renderApp('/')
    await welcome()

    expect(screen.getAllByRole('main')).toHaveLength(1)
    expect(screen.getByRole('link', { name: 'Skip to main content' })).toHaveAttribute('href', '#main-content')
    expect(userMenuButton()).toHaveTextContent('jane@example.com')
    expect(userMenuButton()).toHaveTextContent('JD')
  })

  it('does not mark Home as current on the not-found page, which is still inside the shell', async () => {
    setViewport(DESKTOP)
    server.use(meSignedIn())
    renderApp('/no/such/page')

    expect(await screen.findByRole('heading', { level: 1, name: 'Page not found' })).toBeInTheDocument()
    const home = within(screen.getByRole('navigation', { name: 'Main' })).getByRole('link', { name: 'Home' })
    expect(home).not.toHaveAttribute('aria-current')
  })
})

describe.each([
  ['phone', PHONE],
  ['tablet', TABLET],
])('%s shell (drawer)', (_name, width) => {
  it('has a menu button and no navigation until it is opened', async () => {
    setViewport(width)
    server.use(meSignedIn())
    renderApp('/')
    await welcome()

    expect(screen.queryByRole('navigation')).not.toBeInTheDocument()
    expect(openNavigation()).toBeInTheDocument()
  })

  it('opens the drawer with the navigation and the user menu inside it', async () => {
    setViewport(width)
    server.use(meSignedIn())
    renderApp('/')
    await welcome()

    await userEvent.click(openNavigation())

    const drawer = await screen.findByRole('dialog', { name: 'Navigation' })
    expect(within(drawer).getByRole('navigation', { name: 'Main' })).toBeInTheDocument()
    expect(within(drawer).getByRole('link', { name: 'Home' })).toHaveAttribute('aria-current', 'page')
    expect(within(drawer).getByRole('button', { name: /Jane Doe/ })).toBeInTheDocument()
    expect(screen.getAllByRole('navigation')).toHaveLength(1)
  })

  it('closes on Escape and gives focus back to the menu button', async () => {
    setViewport(width)
    server.use(meSignedIn())
    renderApp('/')
    await welcome()
    await userEvent.click(openNavigation())
    await screen.findByRole('dialog', { name: 'Navigation' })

    await userEvent.keyboard('{Escape}')

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    expect(openNavigation()).toHaveFocus()
  })

  it('closes after following a link', async () => {
    setViewport(width)
    server.use(meSignedIn())
    const { router } = renderApp('/no/such/page')
    await screen.findByRole('heading', { level: 1, name: 'Page not found' })
    await userEvent.click(openNavigation())

    await userEvent.click(await screen.findByRole('link', { name: 'Home' }))

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    expect(router.state.location.pathname).toBe('/')
  })
})

describe('resizing', () => {
  it('swaps the drawer for the sidebar when the window grows, and does not bring the drawer back', async () => {
    setViewport(TABLET)
    server.use(meSignedIn())
    renderApp('/')
    await welcome()
    await userEvent.click(openNavigation())
    await screen.findByRole('dialog', { name: 'Navigation' })

    act(() => setViewport(DESKTOP))
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    expect(screen.getByRole('navigation', { name: 'Main' })).toBeInTheDocument()

    act(() => setViewport(TABLET))
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(screen.queryByRole('navigation')).not.toBeInTheDocument()
  })
})

describe('user menu', () => {
  it('offers the three themes and Sign out, and marks the current theme', async () => {
    setViewport(DESKTOP)
    server.use(meSignedIn())
    renderApp('/')
    await welcome()

    await userEvent.click(userMenuButton())

    expect(await screen.findByRole('menuitemradio', { name: 'System' })).toBeChecked()
    expect(screen.getByRole('menuitemradio', { name: 'Light' })).not.toBeChecked()
    expect(screen.getByRole('menuitemradio', { name: 'Dark' })).not.toBeChecked()
    expect(screen.getByRole('menuitem', { name: 'Sign out' })).toBeInTheDocument()
  })

  it('switches to dark, remembers it, and the choice shows as checked next time', async () => {
    setViewport(DESKTOP)
    server.use(meSignedIn())
    renderApp('/')
    await welcome()
    await userEvent.click(userMenuButton())

    await userEvent.click(await screen.findByRole('menuitemradio', { name: 'Dark' }))

    expect(document.documentElement).toHaveClass('dark')
    expect(window.localStorage.getItem(THEME_STORAGE_KEY)).toBe('dark')
    await userEvent.click(userMenuButton())
    expect(await screen.findByRole('menuitemradio', { name: 'Dark' })).toBeChecked()
  })

  it('opens with the keyboard and closes with Escape, returning focus to its button', async () => {
    setViewport(DESKTOP)
    server.use(meSignedIn())
    renderApp('/')
    await welcome()

    userMenuButton().focus()
    await userEvent.keyboard('{Enter}')
    expect(await screen.findByRole('menu')).toBeInTheDocument()

    await userEvent.keyboard('{Escape}')
    await waitFor(() => expect(screen.queryByRole('menu')).not.toBeInTheDocument())
    expect(userMenuButton()).toHaveFocus()
  })
})

describe('public frame', () => {
  it('wraps /login in one main landmark with the wordmark and no navigation', async () => {
    server.use(meSignedOut())
    renderApp('/login')

    const heading = await screen.findByRole('heading', { level: 1, name: 'Sign in to JobVault' })
    expect(screen.getByRole('main')).toContainElement(heading)
    expect(screen.getAllByText('JobVault').length).toBeGreaterThan(0)
    expect(screen.queryByRole('navigation')).not.toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Skip to main content' })).toBeInTheDocument()
  })
})
