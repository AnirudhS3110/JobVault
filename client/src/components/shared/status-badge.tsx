import { Bookmark, CircleSlash, ClipboardCheck, MessagesSquare, Send, Trophy, Undo2, type LucideIcon } from 'lucide-react'
import { cn } from '@/lib/utils'
import { APPLICATION_STATUS_LABELS, type ApplicationStatus } from '@/types/application-status'

// Tailwind needs whole class names in the source, so each status spells out its own.
const STATUS_STYLES: Record<ApplicationStatus, { icon: LucideIcon; className: string }> = {
  SAVED: { icon: Bookmark, className: 'bg-status-saved text-status-saved-foreground border-status-saved-foot' },
  APPLIED: { icon: Send, className: 'bg-status-applied text-status-applied-foreground border-status-applied-foot' },
  ASSESSMENT: {
    icon: ClipboardCheck,
    className: 'bg-status-assessment text-status-assessment-foreground border-status-assessment-foot',
  },
  INTERVIEW: {
    icon: MessagesSquare,
    className: 'bg-status-interview text-status-interview-foreground border-status-interview-foot',
  },
  OFFER: { icon: Trophy, className: 'bg-status-offer text-status-offer-foreground border-status-offer-foot' },
  REJECTED: {
    icon: CircleSlash,
    className: 'bg-status-rejected text-status-rejected-foreground border-status-rejected-foot',
  },
  WITHDRAWN: {
    icon: Undo2,
    className: 'bg-status-withdrawn text-status-withdrawn-foreground border-status-withdrawn-foot',
  },
}

/**
 * A tracker status drawn as a file-folder tab: flat foot in the status colour, rounded top corners.
 * The label and icon carry the meaning; colour alone never does.
 */
export function StatusBadge({ status, className }: { status: ApplicationStatus; className?: string }) {
  const { icon: Icon, className: colours } = STATUS_STYLES[status]

  return (
    <span
      data-status={status}
      className={cn(
        'inline-flex w-fit shrink-0 items-center gap-1 rounded-t-md rounded-b-[2px] border-b-2 px-2 py-0.5 text-xs font-medium whitespace-nowrap',
        colours,
        className,
      )}
    >
      <Icon aria-hidden="true" className="size-3.5" />
      {APPLICATION_STATUS_LABELS[status]}
    </span>
  )
}
