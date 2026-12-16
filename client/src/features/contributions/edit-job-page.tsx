import { ArrowLeft, SearchX, ShieldAlert } from 'lucide-react'
import { Link, useLocation, useParams } from 'react-router-dom'
import { EmptyState } from '@/components/shared/empty-state'
import { ErrorState } from '@/components/shared/error-state'
import { LoadingSkeleton } from '@/components/shared/loading-skeleton'
import { PageHeader } from '@/components/shared/page-header'
import { Button } from '@/components/ui/button'
import {
  EDIT_DESCRIPTION,
  EDIT_TITLE,
  LOAD_EDIT_ERROR_TITLE,
  LOADING_EDIT_LABEL,
  NOT_OWNER_DESCRIPTION,
  NOT_OWNER_TITLE,
  VIEW_JOB,
} from '@/features/contributions/contributions-copy'
import { EditJobForm } from '@/features/contributions/edit-job-form'
import { editBackTarget, type EditBackTarget } from '@/features/contributions/edit-back-target'
import { isJobId } from '@/features/jobs/jobs-api'
import { NOT_AVAILABLE_DESCRIPTION, NOT_AVAILABLE_TITLE } from '@/features/jobs/jobs-copy'
import { useJob } from '@/features/jobs/use-job'
import { isApiError } from '@/services/api-error'

function BackLink({ back }: { back: EditBackTarget }) {
  return (
    <Button asChild variant="ghost" size="sm" className="mb-3 -ml-2.5">
      <Link to={back.to}>
        <ArrowLeft aria-hidden="true" data-icon="inline-start" />
        {back.label}
      </Link>
    </Button>
  )
}

/**
 * Edit one of your own jobs at `/contributions/:id/edit`. The list leaves out the description, so the job is loaded
 * on its own first. A 404 is "missing, deleted or private to someone else" and the page does not say which (the
 * server does not reveal that a private job exists); a job somebody else added gets no form.
 */
export function EditJobPage() {
  const { id = '' } = useParams()
  const job = useJob(id)
  const back = editBackTarget(useLocation().state, id)

  const notAvailable = !isJobId(id) || (job.isError && isApiError(job.error) && job.error.code === 'NOT_FOUND')
  if (notAvailable) {
    return (
      <>
        <BackLink back={back} />
        <EmptyState
          icon={SearchX}
          headingLevel={1}
          title={NOT_AVAILABLE_TITLE}
          description={NOT_AVAILABLE_DESCRIPTION}
          action={
            <Button asChild>
              <Link to={back.to}>{back.label}</Link>
            </Button>
          }
        />
      </>
    )
  }
  if (job.isError) {
    return (
      <>
        <BackLink back={back} />
        <ErrorState error={job.error} title={LOAD_EDIT_ERROR_TITLE} onRetry={() => void job.refetch()} isRetrying={job.isFetching} />
      </>
    )
  }
  if (!job.data) {
    return (
      <>
        <BackLink back={back} />
        <LoadingSkeleton label={LOADING_EDIT_LABEL} count={5} />
      </>
    )
  }
  if (!job.data.isOwner) {
    return (
      <>
        <BackLink back={back} />
        <EmptyState
          icon={ShieldAlert}
          headingLevel={1}
          title={NOT_OWNER_TITLE}
          description={NOT_OWNER_DESCRIPTION}
          action={
            <Button asChild variant="outline">
              <Link to={`/jobs/${job.data.id}`}>{VIEW_JOB}</Link>
            </Button>
          }
        />
      </>
    )
  }

  return (
    <>
      <BackLink back={back} />
      <PageHeader title={EDIT_TITLE} description={EDIT_DESCRIPTION} />
      <EditJobForm job={job.data} />
    </>
  )
}
