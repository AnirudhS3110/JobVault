import { useDroppable } from '@dnd-kit/core'
import { ErrorState } from '@/components/shared/error-state'
import { LANE_RULES } from '@/components/shared/lane-styles'
import { StatusBadge } from '@/components/shared/status-badge'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { ApplicationCard } from '@/features/applications/application-card'
import type { TrackedApplication } from '@/features/applications/application-schemas'
import {
  LANE_EMPTY,
  LOAD_TRACKER_ERROR_TITLE,
  LOADING_LANE_LABEL,
  laneCount,
  laneLabel,
  showMoreLabel,
} from '@/features/applications/applications-copy'
import type { useTrackerLane } from '@/features/applications/use-tracker-lane'
import { cn } from '@/lib/utils'
import type { ApplicationStatus } from '@/types/application-status'

interface KanbanLaneProps {
  status: ApplicationStatus
  lane: ReturnType<typeof useTrackerLane>
  movingIds: ReadonlySet<string>
  /** The record whose move the server has just saved, if any (it wears a short ring). */
  landedId: string | null
  onMove: (application: TrackedApplication, status: ApplicationStatus) => void
  onRemove: (application: TrackedApplication, menuButton: HTMLElement | null) => void
}

/**
 * One status as a lane, drawn like the dashboard's: the status tab rests on a box with a coloured top rule. It is
 * a drop target for dragged cards. Shows its own loading, error and empty states, so one failing lane never
 * hides the other six. More than 100 cards load 100 at a time.
 */
export function KanbanLane({ status, lane, movingIds, landedId, onMove, onRemove }: KanbanLaneProps) {
  const { setNodeRef, isOver } = useDroppable({ id: status })
  const records = lane.data?.records ?? []
  const total = lane.data?.total ?? 0
  const left = Math.max(0, total - records.length)

  return (
    <section
      data-lane={status}
      aria-label={laneLabel(status)}
      className="flex w-[82vw] max-w-80 shrink-0 snap-start flex-col sm:w-72"
    >
      <div className="flex items-end justify-between gap-2">
        {/* The lane's title is a heading, so the cards' level 3 headings sit under a level 2 one. */}
        <h2 className="relative z-10 -mb-0.5 flex">
          <StatusBadge status={status} />
        </h2>
        {lane.data && (
          <span className="pb-1 text-xs text-muted-foreground tabular-nums">{laneCount(records.length, total)}</span>
        )}
      </div>
      <div
        ref={setNodeRef}
        className={cn(
          'flex min-h-40 flex-1 flex-col gap-2 rounded-b-lg rounded-tr-lg border border-t-2 border-border bg-card/60 p-2 transition-colors',
          LANE_RULES[status],
          isOver && 'bg-muted ring-2 ring-ring/50',
        )}
      >
        {lane.isPending && (
          <div role="status" aria-label={LOADING_LANE_LABEL} className="flex flex-col gap-2">
            <Skeleton className="h-24 w-full" />
            <Skeleton className="h-24 w-full" />
          </div>
        )}
        {lane.isError && records.length === 0 && (
          <ErrorState
            error={lane.error}
            title={LOAD_TRACKER_ERROR_TITLE}
            onRetry={() => void lane.refetch()}
            isRetrying={lane.isFetching}
            className="px-3 py-5 sm:items-start sm:text-left"
          />
        )}
        {lane.isSuccess && records.length === 0 && (
          <p className="px-1 pt-1 text-lg text-muted-foreground">{LANE_EMPTY}</p>
        )}
        {records.length > 0 && (
          <ul aria-label={laneLabel(status)} className="flex flex-col gap-2">
            {records.map((application) => (
              <ApplicationCard
                key={application.id}
                application={application}
                moving={movingIds.has(application.id)}
                landed={landedId === application.id}
                onMove={onMove}
                onRemove={onRemove}
              />
            ))}
          </ul>
        )}
        {records.length > 0 && lane.isError && (
          <ErrorState
            error={lane.error}
            title={LOAD_TRACKER_ERROR_TITLE}
            onRetry={() => void (lane.hasNextPage ? lane.fetchNextPage() : lane.refetch())}
            isRetrying={lane.isFetching}
            className="px-3 py-5 sm:items-start sm:text-left"
          />
        )}
        {lane.hasNextPage && !lane.isError && (
          <Button variant="outline" size="sm" onClick={() => void lane.fetchNextPage()} disabled={lane.isFetchingNextPage}>
            {lane.isFetchingNextPage ? 'Loading…' : showMoreLabel(left)}
          </Button>
        )}
      </div>
    </section>
  )
}
