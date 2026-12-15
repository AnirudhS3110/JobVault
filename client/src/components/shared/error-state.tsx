import { TriangleAlert } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { describeError } from '@/lib/describe-error'
import { cn } from '@/lib/utils'

interface ErrorStateProps {
  error: unknown
  /** What failed to load, for the title ("Couldn't load your jobs"). */
  title?: string
  onRetry?: () => void
  isRetrying?: boolean
  className?: string
}

/** A failed load. Branches on `ApiError.code`, never on the message text, and offers a retry when the caller can. */
export function ErrorState({ error, title = 'Something went wrong', onRetry, isRetrying = false, className }: ErrorStateProps) {
  return (
    <div
      role="alert"
      className={cn(
        'flex flex-col items-start gap-3 rounded-lg border border-destructive/40 bg-destructive/10 px-6 py-8 sm:items-center sm:text-center',
        className,
      )}
    >
      <TriangleAlert aria-hidden="true" className="size-7 text-destructive" />
      <h2 className="text-lg font-semibold">{title}</h2>
      <p className="max-w-prose text-muted-foreground">{describeError(error)}</p>
      {onRetry && (
        <Button variant="outline" onClick={onRetry} disabled={isRetrying}>
          {isRetrying ? 'Trying again…' : 'Try again'}
        </Button>
      )}
    </div>
  )
}
