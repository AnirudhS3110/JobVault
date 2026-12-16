import { CrashScreen } from '@/components/shared/crash-screen'

function reloadPage(): void {
  window.location.reload()
}

/** What stands in for a page whose code could not be fetched (see `loadPage`). Reloading is its one action. */
export function LoadFailedPage() {
  return <CrashScreen variant="load" onRetry={reloadPage} />
}
