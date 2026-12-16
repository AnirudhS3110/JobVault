import { Outlet, useLocation } from 'react-router-dom'
import { useDocumentTitle } from '@/app/use-document-title'
import { useFocusOnNavigation } from '@/app/use-focus-on-navigation'
import { CrashScreen } from '@/components/shared/crash-screen'
import { ErrorBoundary } from '@/components/shared/error-boundary'

function reloadPage(): void {
  window.location.reload()
}

/**
 * The root of the route tree. The frames (shell, public layout) are layout routes below it; see routes.tsx.
 * The two hooks act on every page, so no page sets its own title or moves its own focus. The boundary is the
 * last resort for a crash outside a page (the shell has its own, so a broken page keeps the sidebar).
 */
export function RootLayout() {
  useDocumentTitle()
  useFocusOnNavigation()
  const { pathname } = useLocation()

  return (
    <ErrorBoundary resetKey={pathname} fallback={() => <CrashScreen variant="app" onRetry={reloadPage} />}>
      <Outlet />
    </ErrorBoundary>
  )
}
