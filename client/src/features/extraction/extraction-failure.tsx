import { Ban } from 'lucide-react'
import { EmptyState } from '@/components/shared/empty-state'
import { Button } from '@/components/ui/button'
import { ENTER_BY_HAND, TRY_AGAIN, USE_ANOTHER_LINK } from '@/features/extraction/extraction-copy'
import type { FailureInfo } from '@/features/extraction/extraction-failures'

interface ExtractionFailureProps {
  info: FailureInfo
  /** Reading again starts a new task for the same link. */
  onRetry: () => void
  isRetrying: boolean
  onAnotherLink: () => void
  onEnterByHand: () => void
}

/**
 * A task that ended without a draft. Not an error screen: a site that cannot be read is an expected outcome, so
 * the notice is neutral, says what happened and makes entering the job by hand the main action.
 */
export function ExtractionFailure({ info, onRetry, isRetrying, onAnotherLink, onEnterByHand }: ExtractionFailureProps) {
  return (
    <EmptyState
      icon={Ban}
      title={info.title}
      description={info.body}
      className="max-w-2xl sm:items-start sm:text-left"
      action={
        <div className="flex flex-wrap items-center gap-2">
          <Button type="button" onClick={onEnterByHand}>
            {ENTER_BY_HAND}
          </Button>
          {info.actions.includes('retry') && (
            <Button type="button" variant="outline" onClick={onRetry} disabled={isRetrying}>
              {TRY_AGAIN}
            </Button>
          )}
          {info.actions.includes('another-link') && (
            <Button type="button" variant="outline" onClick={onAnotherLink}>
              {USE_ANOTHER_LINK}
            </Button>
          )}
        </div>
      }
    />
  )
}
