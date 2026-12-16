import { QueryClientProvider } from '@tanstack/react-query'
import { render } from '@testing-library/react'
import type { ReactElement } from 'react'
import { createMemoryRouter, RouterProvider, type RouteObject } from 'react-router-dom'
import { createAppQueryClient } from '@/app/app-query-client'
import { routes } from '@/app/routes'
import { ThemeProvider } from '@/app/theme-provider'
import { Toaster } from '@/components/shared/toaster'
import { AuthProvider } from '@/features/auth/auth-provider'

/** Every route in the given ones and below them, depth first. */
export function flattenRoutes(list: RouteObject[]): RouteObject[] {
  return list.flatMap((route) => [route, ...flattenRoutes(route.children ?? [])])
}

// The pages are loaded on demand (docs/DECISIONS.md V1). A page's first import in a test file takes a second or more
// (the code is transformed and its libraries are evaluated), which would be spent inside the first `findBy*` call of
// the file and make it time out. So the chunks are fetched once, here, before any test of a file that renders the
// app runs, as the static imports did before Stage 9b. A chunk that fails (a test that mocks one to fail) is
// reported by `loadPage` and the test sees the same screen a visitor would.
await Promise.all(
  flattenRoutes(routes).map(async (route) => {
    if (typeof route.lazy === 'function') await route.lazy()
  }),
)

/**
 * Renders the real route table at `path` with a fresh query cache and the same wiring as
 * `AppProviders` (minus the devtools): the theme, the application query client, the AuthProvider
 * and the toast host.
 */
export function renderApp(path = '/') {
  const queryClient = createAppQueryClient()
  const router = createMemoryRouter(routes, { initialEntries: [path] })
  const view = render(
    <ThemeProvider>
      <QueryClientProvider client={queryClient}>
        <AuthProvider>
          <RouterProvider router={router} />
        </AuthProvider>
        <Toaster />
      </QueryClientProvider>
    </ThemeProvider>,
  )
  return { ...view, router, queryClient }
}

/** Renders one component with the theme and the toast host, for component tests that need no routes or session. */
export function renderWithTheme(ui: ReactElement) {
  return render(
    <ThemeProvider>
      {ui}
      <Toaster />
    </ThemeProvider>,
  )
}
