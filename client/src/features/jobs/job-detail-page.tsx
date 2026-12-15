import { ArrowLeft, SearchX } from 'lucide-react'
import { Link, useParams } from 'react-router-dom'
import { EmptyState } from '@/components/shared/empty-state'
import { ErrorState } from '@/components/shared/error-state'
import { PageHeader } from '@/components/shared/page-header'
import { VisibilityBadge } from '@/components/shared/visibility-badge'
import { Button } from '@/components/ui/button'
import { JobDetailSkeleton } from '@/features/jobs/job-detail-skeleton'
import { JobFacts } from '@/features/jobs/job-facts'
import { isJobId } from '@/features/jobs/jobs-api'
import {
  BACK_TO_EXPLORE,
  LOAD_JOB_ERROR_TITLE,
  NO_DESCRIPTION,
  NOT_AVAILABLE_DESCRIPTION,
  NOT_AVAILABLE_TITLE,
} from '@/features/jobs/jobs-copy'
import { SaveButton } from '@/features/jobs/save-button'
import { SkillList } from '@/features/jobs/skill-list'
import { useJob } from '@/features/jobs/use-job'
import { isApiError } from '@/services/api-error'

function BackLink() {
  return (
    <Button asChild variant="ghost" size="sm" className="mb-3 -ml-2.5">
      <Link to="/explore">
        <ArrowLeft aria-hidden="true" data-icon="inline-start" />
        {BACK_TO_EXPLORE}
      </Link>
    </Button>
  )
}

/**
 * One job with its full description. A 404 means "missing, deleted or private to someone else" (docs/API.md "Jobs"),
 * and the page does not say which, so it never reveals that a private job exists.
 */
export function JobDetailPage() {
  const { id = '' } = useParams()
  const job = useJob(id)

  const notAvailable = !isJobId(id) || (job.isError && isApiError(job.error) && job.error.code === 'NOT_FOUND')

  if (notAvailable) {
    return (
      <>
        <BackLink />
        <EmptyState
          icon={SearchX}
          title={NOT_AVAILABLE_TITLE}
          description={NOT_AVAILABLE_DESCRIPTION}
          action={
            <Button asChild>
              <Link to="/explore">{BACK_TO_EXPLORE}</Link>
            </Button>
          }
        />
      </>
    )
  }
  if (job.isError) {
    return (
      <>
        <BackLink />
        <ErrorState error={job.error} title={LOAD_JOB_ERROR_TITLE} onRetry={() => void job.refetch()} isRetrying={job.isFetching} />
      </>
    )
  }
  if (!job.data) {
    return (
      <>
        <BackLink />
        <JobDetailSkeleton />
      </>
    )
  }

  const { data } = job
  return (
    <>
      <BackLink />
      <PageHeader
        title={data.title}
        description={
          <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <span className="text-foreground/80">{data.company}</span>
            {data.isOwner && <VisibilityBadge visibility={data.visibility} />}
          </span>
        }
        actions={<SaveButton job={data} />}
      />
      <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_18rem]">
        <section aria-labelledby="job-description" className="flex min-w-0 flex-col gap-5">
          <h2 id="job-description" className="text-lg font-semibold">
            About this job
          </h2>
          {data.description ? (
            <p className="max-w-prose leading-relaxed whitespace-pre-wrap break-words">{data.description}</p>
          ) : (
            <p className="text-muted-foreground">{NO_DESCRIPTION}</p>
          )}
          <SkillList skills={data.skills} />
        </section>
        <aside aria-label="Job details">
          <JobFacts job={data} />
        </aside>
      </div>
    </>
  )
}
