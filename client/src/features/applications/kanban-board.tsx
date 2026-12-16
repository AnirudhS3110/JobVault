import {
  DndContext,
  pointerWithin,
  rectIntersection,
  DragOverlay,
  KeyboardSensor,
  MeasuringStrategy,
  PointerSensor,
  useSensor,
  useSensors,
  type Announcements,
  type CollisionDetection,
  type DragEndEvent,
  type DragStartEvent,
  type KeyboardCoordinateGetter,
} from '@dnd-kit/core'
import { useState } from 'react'
import { applicationName } from '@/features/applications/application-labels'
import { ApplicationCardFace } from '@/features/applications/application-card'
import type { TrackedApplication } from '@/features/applications/application-schemas'
import {
  BOARD_LABEL,
  DRAG_INSTRUCTIONS,
  announceCancelled,
  announceDropped,
  announceOver,
  announcePickedUp,
} from '@/features/applications/applications-copy'
import { KanbanLane } from '@/features/applications/kanban-lane'
import type { TrackerLanes } from '@/features/applications/use-tracker-lanes'
import { APPLICATION_STATUSES, type ApplicationStatus } from '@/types/application-status'

interface KanbanBoardProps {
  lanes: TrackerLanes
  movingIds: ReadonlySet<string>
  landedId: string | null
  onMove: (application: TrackedApplication, status: ApplicationStatus) => void
  onRemove: (application: TrackedApplication, menuButton: HTMLElement | null) => void
}

function isStatus(value: unknown): value is ApplicationStatus {
  return typeof value === 'string' && (APPLICATION_STATUSES as readonly string[]).includes(value)
}

// With the keyboard the left and right arrows jump one whole lane (a lane is 18rem wide, 25px steps would take
// forever); other keys do not move the card. Space, Enter and Escape still pick up, drop and cancel.
const laneStep = () => (document.querySelector('[data-lane]')?.getBoundingClientRect().width ?? 288) + 12
const keyboardLanes: KeyboardCoordinateGetter = (event, { currentCoordinates }) => {
  if (event.code === 'ArrowRight') return { ...currentCoordinates, x: currentCoordinates.x + laneStep() }
  if (event.code === 'ArrowLeft') return { ...currentCoordinates, x: currentCoordinates.x - laneStep() }
  return undefined
}

// A mouse drops on the lane under the pointer; the keyboard has no pointer, so it uses the card's own position.
const collisionDetection: CollisionDetection = (args) => {
  const underPointer = pointerWithin(args)
  return underPointer.length > 0 ? underPointer : rectIntersection(args)
}

/**
 * The seven lanes in pipeline order, scrolling sideways (snapping on phones so the next lane shows at the edge).
 * Dragging a card to another lane changes its status; the card's menu does the same without dragging.
 */
export function KanbanBoard({ lanes, movingIds, landedId, onMove, onRemove }: KanbanBoardProps) {
  const [active, setActive] = useState<TrackedApplication | null>(null)
  const sensors = useSensors(
    // Pointer drags start after 6px, so a plain click on the card still opens it.
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: keyboardLanes }),
  )

  const find = (id: string | number): TrackedApplication | undefined =>
    APPLICATION_STATUSES.flatMap((status) => lanes[status].data?.records ?? []).find((record) => record.id === id)

  const handleDragStart = (event: DragStartEvent) => setActive(find(event.active.id) ?? null)
  const handleDragEnd = (event: DragEndEvent) => {
    const dragged = find(event.active.id)
    setActive(null)
    const target = event.over?.id
    if (dragged && isStatus(target) && target !== dragged.status) onMove(dragged, target)
  }

  const announcements: Announcements = {
    onDragStart: ({ active: item }) => {
      const record = find(item.id)
      return record ? announcePickedUp(applicationName(record), record.status) : undefined
    },
    onDragOver: ({ active: item, over }) => {
      const record = find(item.id)
      return record && isStatus(over?.id) ? announceOver(applicationName(record), over.id) : undefined
    },
    onDragEnd: ({ active: item, over }) => {
      const record = find(item.id)
      if (!record) return undefined
      return isStatus(over?.id) ? announceDropped(applicationName(record), over.id) : announceCancelled(applicationName(record))
    },
    onDragCancel: ({ active: item }) => {
      const record = find(item.id)
      return record ? announceCancelled(applicationName(record)) : undefined
    },
  }

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={collisionDetection}
      // The lanes move when the board scrolls during a drag; measure them again rather than trust where they were.
      measuring={{ droppable: { strategy: MeasuringStrategy.Always } }}
      // The default scrolls the board from edge to edge in a blink; a slower pace lets a lane be chosen.
      autoScroll={{ acceleration: 4, threshold: { x: 0.15, y: 0.15 } }}
      accessibility={{ announcements, screenReaderInstructions: { draggable: DRAG_INSTRUCTIONS } }}
      onDragStart={handleDragStart}
      onDragEnd={handleDragEnd}
      onDragCancel={() => setActive(null)}
    >
      {/* A region that scrolls must be reachable by keyboard, so it takes focus. */}
      <div
        role="region"
        aria-label={BOARD_LABEL}
        tabIndex={0}
        className="-mx-4 flex snap-x snap-mandatory items-stretch gap-3 overflow-x-auto px-4 pb-4 sm:mx-0 sm:snap-none sm:px-0 focus-visible:outline-2 focus-visible:outline-ring"
      >
        {APPLICATION_STATUSES.map((status) => (
          <KanbanLane key={status} status={status} lane={lanes[status]} movingIds={movingIds} landedId={landedId} onMove={onMove} onRemove={onRemove} />
        ))}
      </div>
      <DragOverlay>
        {active && (
          <div className="w-72 rotate-1 rounded-md border bg-background px-3 py-2.5 shadow-lg">
            <ApplicationCardFace application={active} link={false} />
          </div>
        )}
      </DragOverlay>
    </DndContext>
  )
}
