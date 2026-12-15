import { SessionSplash } from '@/features/auth/session-splash'
import { useAuth } from '@/features/auth/use-auth'
import { AppShell } from '@/layouts/app-shell'
import { PublicLayout } from '@/layouts/public-layout'

/**
 * For pages that exist for everyone (the not-found page): the signed-in shell for a signed-in user, the public
 * frame otherwise. A failed session check also gets the public frame, because the page itself needs no session.
 */
export function SiteLayout() {
  const auth = useAuth()

  if (auth.status === 'loading') return <SessionSplash />
  if (auth.status === 'authenticated') return <AppShell />
  return <PublicLayout />
}
