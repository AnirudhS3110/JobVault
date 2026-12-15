import { Skeleton } from '@/components/ui/skeleton'
import { LOADING_JOB_LABEL } from '@/features/jobs/jobs-copy'

/** The same footprint as the loaded job: a title block, then the description and the facts column. */
export function JobDetailSkeleton() {
  return (
    <div role="status" aria-busy="true" className="flex flex-col gap-8">
      <span className="sr-only">{LOADING_JOB_LABEL}…</span>
      <div aria-hidden="true" className="flex flex-col gap-8">
        <div className="flex flex-col gap-3">
          <Skeleton className="h-9 w-2/3" />
          <Skeleton className="h-5 w-1/3" />
        </div>
        <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_18rem]">
          <Skeleton className="h-64 w-full" />
          <Skeleton className="h-48 w-full" />
        </div>
      </div>
    </div>
  )
}
