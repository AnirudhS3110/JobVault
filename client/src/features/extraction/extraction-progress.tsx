import { Check, Circle, LoaderCircle } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Button } from '@/components/ui/button'
import {
  CURRENT_STEP,
  ENTER_BY_HAND,
  PROGRESS_DESCRIPTION,
  PROGRESS_LIST_LABEL,
  PROGRESS_TITLE,
  QUEUE_HINT,
  STAGE_LABELS,
  STEP_DONE,
} from '@/features/extraction/extraction-copy'
import { progressStageOf, PROGRESS_STAGES, type ExtractionTask } from '@/features/extraction/extraction-schemas'
import { cn } from '@/lib/utils'

/** How long a task may sit in the queue before the page says so. */
const QUEUE_HINT_AFTER_MS = 30_000

interface ExtractionProgressProps {
  task: ExtractionTask
  /** The last check of the task failed, so what is shown may be out of date. */
  lostContact?: string
  onEnterByHand: () => void
}

/**
 * Where the reading is, by the name of the step (never a percentage: the server reports none). The five steps are a
 * real sequence, so they are a list: finished steps get a check, the current one a spinner that stands still under
 * reduced motion, the rest are muted. One status line names the current step for screen readers.
 */
export function ExtractionProgress({ task, lostContact, onEnterByHand }: ExtractionProgressProps) {
  const current = progressStageOf(task.stage) ?? (task.status === 'QUEUED' ? 'QUEUED' : null)
  const currentIndex = current ? PROGRESS_STAGES.indexOf(current) : -1

  const [waitedLong, setWaitedLong] = useState(false)
  useEffect(() => {
    if (current !== 'QUEUED') return undefined
    const timer = setTimeout(() => setWaitedLong(true), QUEUE_HINT_AFTER_MS)
    return () => clearTimeout(timer)
  }, [current])

  return (
    <section aria-labelledby="progress-title" className="flex max-w-2xl flex-col gap-4 rounded-lg border border-border bg-card">
      <div className="flex flex-col gap-1 border-b border-border p-5 sm:p-6">
        <h2 id="progress-title" className="text-lg font-semibold">
          {PROGRESS_TITLE}
        </h2>
        <p className="text-sm text-muted-foreground [overflow-wrap:anywhere]">{task.sourceUrl}</p>
        <p className="pt-1 text-muted-foreground">{PROGRESS_DESCRIPTION}</p>
      </div>
      <p role="status" className="sr-only">
        {current ? STAGE_LABELS[current] : PROGRESS_TITLE}
      </p>
      <ol aria-label={PROGRESS_LIST_LABEL} className="flex flex-col">
        {PROGRESS_STAGES.map((stage, index) => {
          const state = index < currentIndex ? 'done' : index === currentIndex ? 'current' : 'pending'
          return (
            <li
              key={stage}
              aria-current={state === 'current' ? 'step' : undefined}
              className={cn(
                'flex items-center gap-3 border-l-2 px-5 py-2.5 sm:px-6',
                state === 'current' ? 'border-primary bg-primary/5 font-medium' : 'border-transparent',
                state === 'pending' && 'text-muted-foreground',
              )}
            >
              {state === 'done' && <Check aria-hidden="true" className="size-4 text-primary" />}
              {state === 'current' && <LoaderCircle aria-hidden="true" className="size-4 text-primary motion-safe:animate-spin" />}
              {state === 'pending' && <Circle aria-hidden="true" className="size-4" />}
              <span>{STAGE_LABELS[stage]}</span>
              {state === 'done' && <span className="ml-auto text-sm font-normal text-muted-foreground">{STEP_DONE}</span>}
              {state === 'current' && <span className="ml-auto text-sm font-normal text-muted-foreground">{CURRENT_STEP}</span>}
            </li>
          )
        })}
      </ol>
      <div className="flex flex-col items-start gap-3 border-t border-border p-5 sm:p-6">
        {current === 'QUEUED' && waitedLong && <p className="text-sm text-muted-foreground">{QUEUE_HINT}</p>}
        {lostContact && (
          <p role="alert" className="text-sm text-destructive">
            {lostContact}
          </p>
        )}
        <Button type="button" variant="outline" onClick={onEnterByHand}>
          {ENTER_BY_HAND}
        </Button>
      </div>
    </section>
  )
}
