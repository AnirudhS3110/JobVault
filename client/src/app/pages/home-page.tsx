import { Inbox } from 'lucide-react'
import { EmptyState } from '@/components/shared/empty-state'
import { PageHeader } from '@/components/shared/page-header'
import { useAuthenticatedUser } from '@/features/auth/use-auth'

// Temporary signed-in landing page. Stage 4 replaces it with the dashboard and renames the nav item.
export function HomePage() {
  const user = useAuthenticatedUser()
  const firstName = user.name.split(/\s+/)[0] ?? user.name

  return (
    <>
      <PageHeader title={`Welcome, ${firstName}`} description={`Signed in as ${user.email}`} />
      <EmptyState
        icon={Inbox}
        title="Nothing here yet"
        description="Your job feed, tracker and dashboard will appear here as they are added."
      />
    </>
  )
}
