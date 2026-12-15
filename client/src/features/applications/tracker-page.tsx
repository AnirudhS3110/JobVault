import { Inbox } from 'lucide-react'
import { useCallback, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { EmptyState } from '@/components/shared/empty-state'
import { PageHeader } from '@/components/shared/page-header'
import { Button } from '@/components/ui/button'
import type { TrackedApplication } from '@/features/applications/application-schemas'
import {
  EMPTY_TRACKER_DESCRIPTION,
  EMPTY_TRACKER_TITLE,
  EXPLORE_JOBS_ACTION,
  TRACKER_DESCRIPTION,
  TRACKER_TITLE,
} from '@/features/applications/applications-copy'
import { ApplicationSheet } from '@/features/applications/application-sheet'
import { KanbanBoard } from '@/features/applications/kanban-board'
import { RemoveApplicationDialog } from '@/features/applications/remove-application-dialog'
import { useMovingIds, useMoveApplication } from '@/features/applications/use-move-application'
import { useTrackerLanes } from '@/features/applications/use-tracker-lanes'
import { APPLICATION_STATUSES, type ApplicationStatus } from '@/types/application-status'

const SHEET_PARAM = 'application'

/**
 * The tracker: seven lanes, one per status. Moving a card (drag or menu) changes its status at once and is undone
 * if the server refuses. A record opens in a sheet over the board, addressed by `?application=<id>`.
 */
export function TrackerPage() {
  const lanes = useTrackerLanes()
  const move = useMoveApplication()
  const movingIds = useMovingIds()
  const [searchParams, setSearchParams] = useSearchParams()
  const [removing, setRemoving] = useState<TrackedApplication | null>(null)
  const openId = searchParams.get(SHEET_PARAM)

  const { mutate: moveApplication } = move
  const handleMove = useCallback(
    (application: TrackedApplication, status: ApplicationStatus) => moveApplication({ application, status }),
    [moveApplication],
  )
  const closeSheet = useCallback(() => {
    setSearchParams(
      (current) => {
        const next = new URLSearchParams(current)
        next.delete(SHEET_PARAM)
        return next
      },
      { replace: true },
    )
  }, [setSearchParams])

  // Only when every lane has answered and all are empty is the tracker empty; one lane that failed is not "nothing".
  const allEmpty = APPLICATION_STATUSES.every((status) => lanes[status].isSuccess && lanes[status].data.total === 0)

  return (
    <>
      <PageHeader title={TRACKER_TITLE} description={TRACKER_DESCRIPTION} />
      {allEmpty ? (
        <EmptyState
          icon={Inbox}
          title={EMPTY_TRACKER_TITLE}
          description={EMPTY_TRACKER_DESCRIPTION}
          action={
            <Button asChild>
              <Link to="/explore">{EXPLORE_JOBS_ACTION}</Link>
            </Button>
          }
        />
      ) : (
        <KanbanBoard lanes={lanes} movingIds={movingIds} onMove={handleMove} onRemove={setRemoving} />
      )}
      <ApplicationSheet
        applicationId={openId}
        onClose={closeSheet}
        moving={openId !== null && movingIds.has(openId)}
        onMove={handleMove}
        onRemove={setRemoving}
      />
      <RemoveApplicationDialog application={removing} onClose={() => setRemoving(null)} onRemoved={closeSheet} />
    </>
  )
}
