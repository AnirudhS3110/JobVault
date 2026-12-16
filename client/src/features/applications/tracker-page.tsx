import { Inbox } from 'lucide-react'
import { useCallback, useRef, useState } from 'react'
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
import { useLanded } from '@/features/applications/use-landed'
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
  // Where focus goes if the question is cancelled: a card's menu button (its menu item is gone by then). Empty for
  // the sheet's own Remove button, which keeps focus and gets it back by itself.
  const removeReturnFocus = useRef<HTMLElement | null>(null)
  const openId = searchParams.get(SHEET_PARAM)

  const { landedId, markLanded } = useLanded()

  const { mutate: moveApplication } = move
  const handleMove = useCallback(
    (application: TrackedApplication, status: ApplicationStatus) =>
      // The ring is for a move the server has saved; a refused move puts the card back and gets none.
      moveApplication({ application, status }, { onSuccess: () => markLanded(application.id) }),
    [moveApplication, markLanded],
  )
  const requestRemove = useCallback((application: TrackedApplication, menuButton: HTMLElement | null = null) => {
    removeReturnFocus.current = menuButton
    setRemoving(application)
  }, [])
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
        <KanbanBoard lanes={lanes} movingIds={movingIds} landedId={landedId} onMove={handleMove} onRemove={requestRemove} />
      )}
      <ApplicationSheet
        applicationId={openId}
        onClose={closeSheet}
        moving={openId !== null && movingIds.has(openId)}
        onMove={handleMove}
        onRemove={requestRemove}
      />
      <RemoveApplicationDialog
        application={removing}
        onClose={() => setRemoving(null)}
        onRemoved={closeSheet}
        returnFocusRef={removeReturnFocus}
      />
    </>
  )
}
