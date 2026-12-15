import { QueryClientProvider } from '@tanstack/react-query'
import { lazy, Suspense, useState, type ReactNode } from 'react'
import { createAppQueryClient } from '@/app/app-query-client'
import { ThemeProvider } from '@/app/theme-provider'
import { Toaster } from '@/components/shared/toaster'
import { AuthProvider } from '@/features/auth/auth-provider'

// Loaded only in development, so the devtools never reach the production bundle.
const QueryDevtools = import.meta.env.DEV
  ? lazy(() => import('@tanstack/react-query-devtools').then((module) => ({ default: module.ReactQueryDevtools })))
  : null

export function AppProviders({ children }: { children: ReactNode }) {
  const [queryClient] = useState(createAppQueryClient)

  return (
    <ThemeProvider>
      <QueryClientProvider client={queryClient}>
        <AuthProvider>{children}</AuthProvider>
        <Toaster />
        {QueryDevtools && (
          <Suspense fallback={null}>
            <QueryDevtools initialIsOpen={false} />
          </Suspense>
        )}
      </QueryClientProvider>
    </ThemeProvider>
  )
}
