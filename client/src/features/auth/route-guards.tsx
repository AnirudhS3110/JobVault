import { Navigate, Outlet } from 'react-router-dom'
import { AuthErrorScreen } from '@/features/auth/auth-error-screen'
import { SessionSplash } from '@/features/auth/session-splash'
import { useAuth } from '@/features/auth/use-auth'

/**
 * Pages that need a signed-in user. A signed-out visitor goes to /login; there is no "return to the
 * page you wanted" because the backend always sends the browser back to CLIENT_URL after Google
 * (docs/DECISIONS.md D7, N3).
 */
export function ProtectedRoute() {
  const auth = useAuth()

  switch (auth.status) {
    case 'loading':
      return <SessionSplash />
    case 'error':
      return <AuthErrorScreen error={auth.error} onRetry={auth.retry} />
    case 'unauthenticated':
      return <Navigate to="/login" replace />
    case 'authenticated':
      return <Outlet />
  }
}

/** Pages only for visitors (the login page): a signed-in user goes home instead. */
export function PublicOnlyRoute() {
  const auth = useAuth()

  switch (auth.status) {
    case 'loading':
      return <SessionSplash />
    case 'error':
      return <AuthErrorScreen error={auth.error} onRetry={auth.retry} />
    case 'authenticated':
      return <Navigate to="/" replace />
    case 'unauthenticated':
      return <Outlet />
  }
}
