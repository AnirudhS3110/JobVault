import { TriangleAlert } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { ENTER_BY_HAND, TRY_AGAIN } from '@/features/extraction/extraction-copy'
import type { StartFailure } from '@/features/extraction/extraction-failures'
import { InlineNotice } from '@/features/extraction/inline-notice'

type Problem = Exclude<StartFailure, { kind: 'field' } | { kind: 'restricted' }>

interface StartProblemProps {
  problem: Problem
  onRetry: () => void
  isRetrying: boolean
  onEnterByHand: () => void
  /** False where "Enter it by hand" is already on screen next to the notice (the link form has it under the field). */
  withManualAction?: boolean
}

/**
 * Why a link could not even be handed to the reader: the limit (429), the reader being down (503) or anything else.
 * Entering the job by hand is always offered; trying again is offered unless the limit is the reason.
 */
export function StartProblem({ problem, onRetry, isRetrying, onEnterByHand, withManualAction = true }: StartProblemProps) {
  const canRetry = problem.kind !== 'limit'
  return (
    <InlineNotice
      icon={TriangleAlert}
      role="alert"
      tone="warning"
      title={problem.title}
      actions={
        withManualAction || canRetry ? (
        <>
          {withManualAction && (
            <Button type="button" onClick={onEnterByHand}>
              {ENTER_BY_HAND}
            </Button>
          )}
          {canRetry && (
            <Button type="button" variant="outline" onClick={onRetry} disabled={isRetrying}>
              {TRY_AGAIN}
            </Button>
          )}
        </>
        ) : undefined
      }
    >
      {problem.body}
    </InlineNotice>
  )
}
