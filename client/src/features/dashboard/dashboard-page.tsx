import { Inbox } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { EmptyState } from '@/components/shared/empty-state'
import { ErrorState } from '@/components/shared/error-state'
import { PageHeader } from '@/components/shared/page-header'
import { Button } from '@/components/ui/button'
import { CountingNotes } from '@/features/dashboard/counting-notes'
import type { DashboardData } from '@/features/dashboard/dashboard-api'
import {
  BOARD_TITLE,
  DASHBOARD_DESCRIPTION,
  DASHBOARD_TITLE,
  EMPTY_TRACKER_DESCRIPTION,
  EMPTY_TRACKER_TITLE,
  EXPLORE_JOBS_ACTION,
  LOAD_ERROR_TITLE,
  STAT_CAPTIONS,
  STAT_LABELS,
} from '@/features/dashboard/dashboard-copy'
import { DashboardSkeleton } from '@/features/dashboard/dashboard-skeleton'
import { StatCard } from '@/features/dashboard/stat-card'
import { StatusBoard } from '@/features/dashboard/status-board'
import { useDashboard } from '@/features/dashboard/use-dashboard'

const STAT_KEYS = ['saved', 'applications', 'interviews', 'jobsContributed'] as const

function DashboardContent({ data }: { data: DashboardData }) {
  const { counts, applicationsByStatus } = data
  const trackerTotal = Object.values(applicationsByStatus).reduce((sum, count) => sum + count, 0)

  return (
    <div className="flex flex-col gap-8">
      <section aria-labelledby="dashboard-summary">
        <h2 id="dashboard-summary" className="sr-only">
          Summary
        </h2>
        <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-lg border border-border bg-border sm:grid-cols-4">
          {STAT_KEYS.map((key) => (
            <StatCard key={key} label={STAT_LABELS[key]} value={counts[key]} caption={STAT_CAPTIONS[key]} />
          ))}
        </dl>
      </section>

      <section aria-labelledby="dashboard-board" className="flex flex-col gap-4">
        <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
          <h2 id="dashboard-board" className="text-lg font-semibold">
            {BOARD_TITLE}
          </h2>
          {trackerTotal > 0 && <p className="text-sm text-muted-foreground">{trackerTotal} in your tracker</p>}
        </div>
        {trackerTotal === 0 ? (
          <EmptyState
            icon={Inbox}
            headingLevel={3}
            title={EMPTY_TRACKER_TITLE}
            description={EMPTY_TRACKER_DESCRIPTION}
            action={
              <Button asChild>
                <Link to="/explore">{EXPLORE_JOBS_ACTION}</Link>
              </Button>
            }
          />
        ) : (
          <StatusBoard counts={applicationsByStatus} />
        )}
      </section>

      <CountingNotes />
    </div>
  )
}

/** The signed-in landing page (`/`): the four PRD numbers and the tracker by status, from one request. */
export function DashboardPage() {
  const { data, isError, isFetching, error, refetch } = useDashboard()

  // After "Try again" the query goes back to pending and forgets its error. Remember the last one, so the error
  // stays on screen (with "Trying again…") instead of flashing to a skeleton and taking the focused button away.
  const [lastError, setLastError] = useState<unknown>(null)
  if (isError && lastError !== error) setLastError(error)

  let content
  if (data) {
    // A known answer wins over a failed background refresh: the numbers stay, nothing flashes.
    content = <DashboardContent data={data} />
  } else if (isError || (isFetching && lastError !== null)) {
    content = (
      <ErrorState
        error={isError ? error : lastError}
        title={LOAD_ERROR_TITLE}
        isRetrying={!isError}
        onRetry={() => void refetch()}
      />
    )
  } else {
    content = <DashboardSkeleton />
  }

  return (
    <>
      <PageHeader title={DASHBOARD_TITLE} description={DASHBOARD_DESCRIPTION} />
      {content}
    </>
  )
}
