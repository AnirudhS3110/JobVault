import { QueryClientProvider } from '@tanstack/react-query'
import { render } from '@testing-library/react'
import type { ReactElement } from 'react'
import { createMemoryRouter, RouterProvider } from 'react-router-dom'
import { createAppQueryClient } from '@/app/app-query-client'
import { routes } from '@/app/routes'
import { ThemeProvider } from '@/app/theme-provider'
import { Toaster } from '@/components/shared/toaster'
import { AuthProvider } from '@/features/auth/auth-provider'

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
