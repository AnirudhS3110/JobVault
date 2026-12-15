import { Skeleton } from '@/components/ui/skeleton'
import { LOADING_LABEL } from '@/features/dashboard/dashboard-copy'
import { APPLICATION_STATUSES } from '@/types/application-status'

/** The same footprint as the loaded page (the numbers panel and seven lanes), so nothing jumps when the data arrives. */
export function DashboardSkeleton() {
  return (
    <div role="status" aria-busy="true" className="flex flex-col gap-8">
      <span className="sr-only">{LOADING_LABEL}…</span>
      <div aria-hidden="true" className="flex flex-col gap-8">
        <Skeleton className="h-36 w-full sm:h-28" />
        <div className="grid grid-cols-2 gap-x-3 gap-y-5 sm:grid-cols-4 xl:grid-cols-7">
          {APPLICATION_STATUSES.map((status) => (
            <Skeleton key={status} className="h-28 w-full" />
          ))}
        </div>
      </div>
    </div>
  )
}
