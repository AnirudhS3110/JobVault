import { Skeleton } from '@/components/ui/skeleton'
import { cn } from '@/lib/utils'

interface LoadingSkeletonProps {
  /** `rows`: a list of lines. `cards`: a grid of blocks. */
  variant?: 'rows' | 'cards'
  count?: number
  /** What is loading, read out by screen readers ("Loading jobs"). */
  label?: string
  className?: string
}

/** Placeholder shapes while data loads. Announced once as a status, the shapes themselves are hidden. */
export function LoadingSkeleton({ variant = 'rows', count = 5, label = 'Loading', className }: LoadingSkeletonProps) {
  const items = Array.from({ length: count }, (_, index) => index)

  return (
    <div role="status" aria-busy="true" className={className}>
      <span className="sr-only">{label}…</span>
      <div
        aria-hidden="true"
        className={cn(variant === 'rows' ? 'flex flex-col gap-3' : 'grid gap-4 sm:grid-cols-2 xl:grid-cols-3')}
      >
        {items.map((index) => (
          <Skeleton key={index} className={variant === 'rows' ? 'h-14 w-full' : 'h-36 w-full'} />
        ))}
      </div>
    </div>
  )
}
