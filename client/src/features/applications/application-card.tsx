import { useDraggable } from '@dnd-kit/core'
import { GripVertical } from 'lucide-react'
import { Link } from 'react-router-dom'
import { LANE_LANDED_RINGS } from '@/components/shared/lane-styles'
import { applicationName, unavailableNotice } from '@/features/applications/application-labels'
import type { TrackedApplication } from '@/features/applications/application-schemas'
import { NO_NOTES, appliedOn, dragHandleLabel, savedOn } from '@/features/applications/applications-copy'
import { StatusMenu } from '@/features/applications/status-menu'
import { UnavailableJobNotice } from '@/features/applications/unavailable-job-notice'
import { formatDate } from '@/lib/format-date'
import { cn } from '@/lib/utils'
import type { ApplicationStatus } from '@/types/application-status'

/**
 * What a card says, without any controls: the job (or the notice that stands in for it), its dates and the start
 * of the person's notes. `link` makes the title the way to open the record; the drag overlay shows it as plain text.
 * Every string is plain text.
 */
export function ApplicationCardFace({ application, link }: { application: TrackedApplication; link: boolean }) {
  const notice = unavailableNotice(application)
  const saved = formatDate(application.savedAt)
  const applied = application.appliedAt ? formatDate(application.appliedAt) : ''
  const name = applicationName(application)

  const title = notice ? (
    <UnavailableJobNotice notice={notice} variant="card" />
  ) : (
    <span className="text-[0.95rem] leading-snug font-semibold text-balance break-words">{name}</span>
  )

  return (
    <div className="flex min-w-0 flex-col gap-1.5">
      <div className="min-w-0">
        <h3>
          {link ? (
            <Link
              to={`?application=${application.id}`}
              className="rounded-sm after:absolute after:inset-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
            >
              {title}
            </Link>
          ) : (
            title
          )}
        </h3>
        {application.job && <p className="truncate text-sm text-foreground/80">{application.job.company}</p>}
      </div>
      <p className={cn('line-clamp-2 text-sm break-words', application.notes ? 'text-foreground/80' : 'text-muted-foreground')}>
        {application.notes || NO_NOTES}
      </p>
      <p className="flex flex-wrap gap-x-3 text-xs text-muted-foreground">
        {saved && <time dateTime={application.savedAt}>{savedOn(saved)}</time>}
        {applied && <time dateTime={application.appliedAt ?? undefined}>{appliedOn(applied)}</time>}
      </p>
    </div>
  )
}

interface ApplicationCardProps {
  application: TrackedApplication
  /** A move for this record is in flight: it cannot be dragged or moved again until the server answers. */
  moving: boolean
  /** The server has just saved a move of this record: it wears a short ring in its lane's colour (docs/DECISIONS.md V5). */
  landed: boolean
  onMove: (application: TrackedApplication, status: ApplicationStatus) => void
  /** `menuButton` is the card's own menu button, which the question that follows gives focus back to. */
  onRemove: (application: TrackedApplication, menuButton: HTMLElement | null) => void
}

/**
 * One tracked job in a lane. The title opens the record (stretched over the card); the grip drags it (mouse, pen
 * or keyboard; hidden on touch screens, where swiping scrolls the board); the menu changes the status without
 * dragging, which is the way for touch and for anyone who cannot drag.
 */
export function ApplicationCard({ application, moving, landed, onMove, onRemove }: ApplicationCardProps) {
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, isDragging } = useDraggable({
    id: application.id,
    disabled: moving,
  })
  const name = applicationName(application)

  return (
    <li
      ref={setNodeRef}
      data-application={application.id}
      // `index.css` draws the ring from this attribute and fades it; under reduced motion it stays as it is.
      data-landed={landed || undefined}
      aria-busy={moving}
      className={cn(
        'relative flex items-start gap-1 rounded-md border bg-background py-2.5 pr-1.5 pl-1 transition-colors hover:border-foreground/30',
        application.availability.state !== 'AVAILABLE' && 'border-dashed',
        isDragging && 'opacity-40',
        moving && 'opacity-70',
        landed && LANE_LANDED_RINGS[application.status],
      )}
    >
      <button
        ref={setActivatorNodeRef}
        type="button"
        {...attributes}
        {...listeners}
        aria-label={dragHandleLabel(name)}
        disabled={moving}
        className="relative z-10 mt-0.5 flex h-6 w-5 shrink-0 cursor-grab touch-none items-center justify-center rounded-sm text-muted-foreground hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring pointer-coarse:hidden disabled:cursor-default disabled:opacity-40"
      >
        <GripVertical aria-hidden="true" className="size-4" />
      </button>
      <div className="min-w-0 flex-1 pl-1 pointer-coarse:pl-2">
        <ApplicationCardFace application={application} link />
      </div>
      <div className="relative z-10 shrink-0">
        <StatusMenu
          variant="icon"
          status={application.status}
          name={name}
          disabled={moving}
          onMove={(status) => onMove(application, status)}
          onRemove={(menuButton) => onRemove(application, menuButton)}
        />
      </div>
    </li>
  )
}
