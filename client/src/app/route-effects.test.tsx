import { act, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createMemoryRouter, Link, Outlet, RouterProvider, type RouteObject } from 'react-router-dom'
import { describe, expect, it } from 'vitest'
import { titleFromMatches } from '@/app/route-handle'
import { useDocumentTitle } from '@/app/use-document-title'
import { useFocusOnNavigation } from '@/app/use-focus-on-navigation'

function Harness() {
  useDocumentTitle()
  useFocusOnNavigation()
  return <Outlet />
}

function Page({ heading }: { heading: string | null }) {
  return (
    <main id="main-content" tabIndex={-1}>
      {heading && <h1>{heading}</h1>}
      <Link to="/b">Go to B</Link>
    </main>
  )
}

const routes: RouteObject[] = [
  {
    element: <Harness />,
    children: [
      { path: '/a', handle: { title: 'Page A' }, element: <Page heading="Heading A" /> },
      { path: '/b', handle: { title: 'Page B' }, element: <Page heading="Heading B" /> },
      { path: '/no-title', element: <Page heading="No title" /> },
      { path: '/no-heading', handle: { title: 'No heading' }, element: <Page heading={null} /> },
      {
        path: '/parent',
        handle: { title: 'Parent' },
        element: <Outlet />,
        children: [{ path: 'child', handle: { title: 'Child' }, element: <Page heading="Child" /> }],
      },
      { path: '/empty-title', handle: { title: '' }, element: <Page heading="Empty" /> },
    ],
  },
]

function renderAt(path: string) {
  const router = createMemoryRouter(routes, { initialEntries: [path] })
  render(<RouterProvider router={router} />)
  return router
}

describe('titleFromMatches', () => {
  it('uses the deepest handle with a title', () => {
    expect(titleFromMatches([{ handle: { title: 'Outer' } }, { handle: undefined }, { handle: { title: 'Inner' } }])).toBe('Inner – JobVault')
  })

  it.each([undefined, null, 'text', 42, {}, { title: 7 }, { title: '' }])('ignores the handle %j', (handle) => {
    expect(titleFromMatches([{ handle }])).toBe('JobVault')
  })
})

describe('document title', () => {
  it('shows the title of the route', () => {
    renderAt('/a')
    expect(document.title).toBe('Page A – JobVault')
  })

  it('changes when the route changes', async () => {
    const router = renderAt('/a')
    await act(() => router.navigate('/b'))
    expect(document.title).toBe('Page B – JobVault')
  })

  it('lets a nested route override its parent', () => {
    renderAt('/parent/child')
    expect(document.title).toBe('Child – JobVault')
  })

  it('falls back to the product name when no route has a title', () => {
    renderAt('/no-title')
    expect(document.title).toBe('JobVault')
  })

  it('falls back when the title is empty', () => {
    renderAt('/empty-title')
    expect(document.title).toBe('JobVault')
  })
})

describe('focus on navigation', () => {
  it('does not move focus on the first load', () => {
    renderAt('/a')
    expect(document.body).toHaveFocus()
  })

  it('moves focus to the heading of the new page, without adding a tab stop', async () => {
    const router = renderAt('/a')
    await act(() => router.navigate('/b'))

    const heading = screen.getByRole('heading', { name: 'Heading B' })
    expect(heading).toHaveFocus()
    expect(heading).toHaveAttribute('tabindex', '-1')
  })

  it('moves focus when a link is followed', async () => {
    renderAt('/a')
    await userEvent.click(screen.getByRole('link', { name: 'Go to B' }))
    expect(screen.getByRole('heading', { name: 'Heading B' })).toHaveFocus()
  })

  it('focuses the main landmark when the page has no heading', async () => {
    const router = renderAt('/a')
    await act(() => router.navigate('/no-heading'))
    expect(screen.getByRole('main')).toHaveFocus()
  })

  it('leaves focus alone when only the query string changes', async () => {
    const router = renderAt('/a')
    const link = screen.getByRole('link', { name: 'Go to B' })
    link.focus()

    await act(() => router.navigate('/a?q=data'))
    expect(link).toHaveFocus()
  })

  it('leaves focus alone when only the hash changes', async () => {
    const router = renderAt('/a')
    const link = screen.getByRole('link', { name: 'Go to B' })
    link.focus()

    await act(() => router.navigate('/a#section'))
    expect(link).toHaveFocus()
  })
})
