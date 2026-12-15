import { StatusBadge } from '@/components/shared/status-badge'
import { BOARD_TITLE } from '@/features/dashboard/dashboard-copy'
import { cn } from '@/lib/utils'
import { APPLICATION_STATUSES, type ApplicationStatus } from '@/types/application-status'

// Tailwind needs whole class names in the source, so each status spells out its own top rule. It is the same
// colour as the foot of the status tab, so the tab looks like it rests on the lane.
const LANE_RULES: Record<ApplicationStatus, string> = {
  SAVED: 'border-t-status-saved-foot',
  APPLIED: 'border-t-status-applied-foot',
  ASSESSMENT: 'border-t-status-assessment-foot',
  INTERVIEW: 'border-t-status-interview-foot',
  OFFER: 'border-t-status-offer-foot',
  REJECTED: 'border-t-status-rejected-foot',
  WITHDRAWN: 'border-t-status-withdrawn-foot',
}

interface StatusBoardProps {
  counts: Record<ApplicationStatus, number>
}

/**
 * The tracker as seven lanes in pipeline order, the same order the tracker board will use. The dashboard only
 * has counts, so a lane shows its number and never invents cards. Always all seven; an empty lane says "None".
 * Colour is never the only signal: every lane has its label, its icon and its number.
 */
export function StatusBoard({ counts }: StatusBoardProps) {
  return (
    <ol aria-label={BOARD_TITLE} className="grid grid-cols-2 gap-x-3 gap-y-5 sm:grid-cols-4 xl:grid-cols-7">
      {APPLICATION_STATUSES.map((status) => {
        const count = counts[status]
        return (
          <li key={status} data-lane={status} className="flex min-w-0 flex-col">
            <StatusBadge status={status} className="relative z-10 -mb-0.5" />
            <div
              className={cn(
                'flex min-h-24 flex-1 flex-col justify-center gap-0.5 rounded-b-lg rounded-tr-lg border border-t-2 border-border px-3 py-3',
                LANE_RULES[status],
                count === 0 ? 'border-dashed bg-card/50' : 'bg-card',
              )}
            >
              {count === 0 ? (
                <span className="text-lg text-muted-foreground">None</span>
              ) : (
                <>
                  <span className="text-3xl leading-tight font-semibold tabular-nums">{count}</span>{' '}
                  <span className="text-sm text-muted-foreground">{count === 1 ? 'job' : 'jobs'}</span>
                </>
              )}
            </div>
          </li>
        )
      })}
    </ol>
  )
}
