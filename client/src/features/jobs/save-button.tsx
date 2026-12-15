import { Bookmark, BookmarkCheck } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { ConfirmDialog } from '@/components/shared/confirm-dialog'
import { StatusBadge } from '@/components/shared/status-badge'
import { Button } from '@/components/ui/button'
import { PENDING_APPLICATION_ID } from '@/features/jobs/job-cache'
import type { Job } from '@/features/jobs/job-schemas'
import { OPEN_IN_TRACKER, SAVE, UNSAVE, UNSAVE_CONFIRM_ACTION, UNSAVE_CONFIRM_TITLE, unsaveConfirmDescription } from '@/features/jobs/jobs-copy'
import { useSaveJob } from '@/features/jobs/use-save-job'
import { APPLICATION_STATUS_LABELS } from '@/types/application-status'

/**
 * Save or un-save a job. Saved: the job's current tracker status as a tab, a link to its record in the tracker, and
 * "Unsave". The same button stays in place when the state flips, so keyboard focus is not lost. Un-saving always
 * asks first, because it deletes the status and any notes and dates, and this list cannot tell whether there are
 * notes (docs/DECISIONS.md R3).
 */
export function SaveButton({ job }: { job: Pick<Job, 'id' | 'title' | 'application'> }) {
  const { save, unsave } = useSaveJob(job.id)
  const [confirmOpen, setConfirmOpen] = useState(false)
  const { application } = job

  // Just saved: the server has not answered yet, so there is no id to un-save with.
  const settling = application?.id === PENDING_APPLICATION_ID

  const handleClick = () => {
    if (!application) save.mutate()
    else setConfirmOpen(true)
  }

  return (
    <div className="flex items-center gap-2">
      {application && <StatusBadge status={application.status} />}
      {application && !settling && (
        <Link
          to={`/tracker?application=${application.id}`}
          className="rounded-sm text-sm text-primary underline underline-offset-4 hover:text-primary/80 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
        >
          {OPEN_IN_TRACKER}
          <span className="sr-only"> {job.title}</span>
        </Link>
      )}
      <Button
        variant={application ? 'ghost' : 'outline'}
        aria-label={`${application ? UNSAVE : SAVE} ${job.title}`}
        aria-disabled={settling}
        aria-busy={settling}
        onClick={() => !settling && handleClick()}
      >
        {application ? <BookmarkCheck aria-hidden="true" data-icon="inline-start" /> : <Bookmark aria-hidden="true" data-icon="inline-start" />}
        {application ? UNSAVE : SAVE}
      </Button>
      {application && (
        <ConfirmDialog
          open={confirmOpen}
          onOpenChange={setConfirmOpen}
          title={UNSAVE_CONFIRM_TITLE}
          description={unsaveConfirmDescription(APPLICATION_STATUS_LABELS[application.status])}
          confirmLabel={UNSAVE_CONFIRM_ACTION}
          destructive
          onConfirm={() => {
            setConfirmOpen(false)
            unsave.mutate(application)
          }}
        />
      )}
    </div>
  )
}
