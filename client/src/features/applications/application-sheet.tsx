import { Trash2 } from 'lucide-react'
import { useCallback, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { ConfirmDialog } from '@/components/shared/confirm-dialog'
import { ErrorState } from '@/components/shared/error-state'
import { ExternalLink } from '@/components/shared/external-link'
import { Button } from '@/components/ui/button'
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet'
import { Skeleton } from '@/components/ui/skeleton'
import { ApplicationForm } from '@/features/applications/application-form'
import { applicationName, unavailableNotice } from '@/features/applications/application-labels'
import type { TrackedApplication } from '@/features/applications/application-schemas'
import { isApplicationId } from '@/features/applications/applications-api'
import {
  DISCARD_ACTION,
  DISCARD_DESCRIPTION,
  DISCARD_TITLE,
  GONE_DESCRIPTION,
  GONE_TITLE,
  KEEP_EDITING,
  LOADING_DETAIL_LABEL,
  LOAD_DETAIL_ERROR_TITLE,
  ORIGINAL_POSTING,
  REMOVE_ACTION,
  SHEET_DESCRIPTION,
  STATUS_FIELD_LABEL,
  VIEW_JOB,
  changedOn,
} from '@/features/applications/applications-copy'
import { StatusMenu } from '@/features/applications/status-menu'
import { UnavailableJobNotice } from '@/features/applications/unavailable-job-notice'
import { useApplication } from '@/features/applications/use-application'
import { JobMeta } from '@/features/jobs/job-meta'
import { formatDate } from '@/lib/format-date'
import { isApiError } from '@/services/api-error'
import type { ApplicationStatus } from '@/types/application-status'

interface ApplicationSheetProps {
  /** The `application` search parameter; the sheet is open while it holds a value. */
  applicationId: string | null
  onClose: () => void
  moving: boolean
  onMove: (application: TrackedApplication, status: ApplicationStatus) => void
  onRemove: (application: TrackedApplication) => void
}

function SheetBody({
  application,
  moving,
  onMove,
  onRemove,
  onDirtyChange,
}: Pick<ApplicationSheetProps, 'moving' | 'onMove' | 'onRemove'> & {
  application: TrackedApplication
  onDirtyChange: (dirty: boolean) => void
}) {
  const location = useLocation()
  const notice = unavailableNotice(application)
  const changed = formatDate(application.statusUpdatedAt)
  const { job } = application

  return (
    <div className="flex flex-col gap-6 overflow-y-auto px-4 pb-6">
      <section aria-label={STATUS_FIELD_LABEL} className="flex flex-col gap-1.5">
        <StatusMenu
          variant="field"
          status={application.status}
          name={applicationName(application)}
          disabled={moving}
          onMove={(status) => onMove(application, status)}
        />
        {changed && <p className="text-xs text-muted-foreground">{changedOn(changed)}</p>}
      </section>

      <section aria-label="Job" className="flex flex-col gap-2">
        {notice && <UnavailableJobNotice notice={notice} variant="sheet" />}
        {job && (
          <>
            <JobMeta job={job} />
            <p className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm">
              <Link
                to={`/jobs/${job.id}`}
                state={{ from: `${location.pathname}${location.search}` }}
                className="text-primary underline underline-offset-4 hover:text-primary/80"
              >
                {VIEW_JOB}
              </Link>
              <ExternalLink href={job.sourceUrl}>{ORIGINAL_POSTING}</ExternalLink>
            </p>
          </>
        )}
      </section>

      <ApplicationForm application={application} onDirtyChange={onDirtyChange} />

      <div className="border-t pt-4">
        <Button variant="destructive" onClick={() => onRemove(application)}>
          <Trash2 aria-hidden="true" data-icon="inline-start" />
          {REMOVE_ACTION}
        </Button>
      </div>
    </div>
  )
}

function SheetContents({ id, ...rest }: Omit<ApplicationSheetProps, 'applicationId' | 'onClose'> & { id: string; onDirtyChange: (dirty: boolean) => void }) {
  const detail = useApplication(id)
  const gone = !isApplicationId(id) || (detail.isError && isApiError(detail.error) && detail.error.code === 'NOT_FOUND')

  if (gone) return <GoneNotice />
  if (detail.isError && !detail.data) {
    return <ErrorState error={detail.error} title={LOAD_DETAIL_ERROR_TITLE} onRetry={() => void detail.refetch()} isRetrying={detail.isFetching} className="mx-4" />
  }
  if (!detail.data) {
    return (
      <div role="status" aria-label={LOADING_DETAIL_LABEL} className="flex flex-col gap-4 px-4">
        <Skeleton className="h-9 w-full" />
        <Skeleton className="h-24 w-full" />
        <Skeleton className="h-32 w-full" />
      </div>
    )
  }
  return <SheetBody application={detail.data} {...rest} />
}

function GoneNotice() {
  return (
    <div className="mx-4 flex flex-col gap-1 rounded-lg border border-dashed px-4 py-6">
      <p className="font-medium">{GONE_TITLE}</p>
      <p className="text-sm text-muted-foreground">{GONE_DESCRIPTION}</p>
    </div>
  )
}

/**
 * One record on the side: status, the job (or why it is gone), notes, applied date and removal. It is open while the
 * URL has `?application=<id>`, so "Open in tracker" can link straight to it. Closing with unsaved edits asks first.
 */
export function ApplicationSheet({ applicationId, onClose, ...rest }: ApplicationSheetProps) {
  const [dirty, setDirty] = useState(false)
  const [confirmClose, setConfirmClose] = useState(false)
  const onDirtyChange = useCallback((next: boolean) => setDirty(next), [])
  const detail = useApplication(applicationId ?? '')
  const name = detail.data ? applicationName(detail.data) : 'Tracker entry'
  const company = detail.data?.job?.company

  const requestClose = () => {
    if (dirty) setConfirmClose(true)
    else onClose()
  }

  return (
    <>
      <Sheet open={applicationId !== null} onOpenChange={(open) => !open && requestClose()}>
        <SheetContent className="w-full gap-4 sm:max-w-md">
          <SheetHeader className="pr-12">
            <SheetTitle className="font-sans text-lg font-semibold text-balance break-words">{name}</SheetTitle>
            <SheetDescription>{company ?? SHEET_DESCRIPTION}</SheetDescription>
          </SheetHeader>
          {applicationId && <SheetContents id={applicationId} onDirtyChange={onDirtyChange} {...rest} />}
        </SheetContent>
      </Sheet>
      <ConfirmDialog
        open={confirmClose}
        onOpenChange={setConfirmClose}
        title={DISCARD_TITLE}
        description={DISCARD_DESCRIPTION}
        confirmLabel={DISCARD_ACTION}
        cancelLabel={KEEP_EDITING}
        destructive
        onConfirm={() => {
          setConfirmClose(false)
          setDirty(false)
          onClose()
        }}
      />
    </>
  )
}
