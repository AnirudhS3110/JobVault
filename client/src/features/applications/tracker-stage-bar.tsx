import { STAGE_BAR_LABEL, stageLabel } from '@/features/applications/applications-copy'
import { cn } from '@/lib/utils'
import { APPLICATION_STATUSES, APPLICATION_STATUS_LABELS, type ApplicationStatus } from '@/types/application-status'

/** How many jobs a status has, or `null` when that status could not be loaded (never a false 0). */
export type StageTotals = Record<ApplicationStatus, number | null>

// Tailwind needs whole class names in the source, so each status spells out its own colours: the tab's fill and text
// when it is the chosen one, and a rule along its foot in the status's strong colour.
const ACTIVE_STYLES: Record<ApplicationStatus, string> = {
  SAVED: 'bg-status-saved text-status-saved-foreground shadow-[inset_0_-3px_0_0_var(--status-saved-foot)]',
  APPLIED: 'bg-status-applied text-status-applied-foreground shadow-[inset_0_-3px_0_0_var(--status-applied-foot)]',
  ASSESSMENT: 'bg-status-assessment text-status-assessment-foreground shadow-[inset_0_-3px_0_0_var(--status-assessment-foot)]',
  INTERVIEW: 'bg-status-interview text-status-interview-foreground shadow-[inset_0_-3px_0_0_var(--status-interview-foot)]',
  OFFER: 'bg-status-offer text-status-offer-foreground shadow-[inset_0_-3px_0_0_var(--status-offer-foot)]',
  REJECTED: 'bg-status-rejected text-status-rejected-foreground shadow-[inset_0_-3px_0_0_var(--status-rejected-foot)]',
  WITHDRAWN: 'bg-status-withdrawn text-status-withdrawn-foreground shadow-[inset_0_-3px_0_0_var(--status-withdrawn-foot)]',
}

// A point on the right and a notch on the left, 14px deep. The next tab overlaps by 12px, so the tabs nest with a thin gap.
const ARROW = '[clip-path:polygon(0_0,calc(100%-14px)_0,100%_50%,calc(100%-14px)_100%,0_100%,14px_50%)]'
const FIRST_ARROW = '[clip-path:polygon(0_0,calc(100%-14px)_0,100%_50%,calc(100%-14px)_100%,0_100%)]'

interface TrackerStageBarProps {
  totals: StageTotals
  /** The status the table is narrowed to, or `null` for every job. */
  active: ApplicationStatus | null
  onChange: (status: ApplicationStatus | null) => void
}

/**
 * The pipeline in seven arrow-shaped tabs, one per status, each with its count. A tab is a toggle: choosing it narrows
 * the table to that status, choosing it again shows every job.
 */
export function TrackerStageBar({ totals, active, onChange }: TrackerStageBarProps) {
  return (
    <div role="group" aria-label={STAGE_BAR_LABEL} className="flex overflow-x-auto pb-1">
      {APPLICATION_STATUSES.map((status, index) => {
        const total = totals[status]
        const isActive = active === status
        return (
          <button
            key={status}
            type="button"
            aria-pressed={isActive}
            aria-label={stageLabel(status, total)}
            data-stage={status}
            onClick={() => onChange(isActive ? null : status)}
            className={cn(
              'flex h-16 min-w-28 flex-1 flex-col items-center justify-center gap-0.5 px-5 text-center transition-colors focus-visible:underline focus-visible:outline-2 focus-visible:-outline-offset-4 focus-visible:outline-ring',
              index === 0 ? FIRST_ARROW : cn(ARROW, '-ml-3'),
              isActive ? ACTIVE_STYLES[status] : 'bg-muted/60 text-muted-foreground hover:bg-muted hover:text-foreground',
            )}
          >
            <span aria-hidden="true" className="text-xl leading-none font-semibold tabular-nums">
              {total === null ? '?' : total === 0 ? '–' : total}
            </span>
            <span aria-hidden="true" className="text-[0.7rem] font-semibold tracking-wide uppercase">
              {APPLICATION_STATUS_LABELS[status]}
            </span>
          </button>
        )
      })}
    </div>
  )
}
