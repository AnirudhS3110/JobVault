import type { Job } from '@/features/jobs/job-schemas'
import { JobRow } from '@/features/jobs/job-row'
import { RESULTS_LABEL } from '@/features/jobs/jobs-copy'
import { cn } from '@/lib/utils'

/** The rows of one page. While the next page loads the old one stays, dimmed and marked busy. */
export function JobList({ jobs, isRefreshing }: { jobs: readonly Job[]; isRefreshing: boolean }) {
  return (
    <ul
      aria-label={RESULTS_LABEL}
      aria-busy={isRefreshing}
      className={cn(
        'divide-y divide-border overflow-hidden rounded-lg border border-border bg-card transition-opacity',
        isRefreshing && 'opacity-60',
      )}
    >
      {jobs.map((job) => (
        <JobRow key={job.id} job={job} />
      ))}
    </ul>
  )
}
