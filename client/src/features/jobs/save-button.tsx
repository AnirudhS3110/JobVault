import { Bookmark, BookmarkCheck } from 'lucide-react'
import { useState } from 'react'
import { ConfirmDialog } from '@/components/shared/confirm-dialog'
import { StatusBadge } from '@/components/shared/status-badge'
import { Button } from '@/components/ui/button'
import { PENDING_APPLICATION_ID } from '@/features/jobs/job-cache'
import type { Job } from '@/features/jobs/job-schemas'
import { SAVE, UNSAVE, UNSAVE_CONFIRM_ACTION, UNSAVE_CONFIRM_TITLE, unsaveConfirmDescription } from '@/features/jobs/jobs-copy'
import { useSaveJob } from '@/features/jobs/use-save-job'
import { APPLICATION_STATUS_LABELS } from '@/types/application-status'

/**
 * Save or un-save a job. Saved: the job's current tracker status as a tab, plus "Unsave". The same button
 * stays in place when the state flips, so keyboard focus is not lost. A job that has moved past Saved asks
 * before it is removed, because removing deletes the status, notes and dates (docs/DECISIONS.md Q5).
 */
export function SaveButton({ job }: { job: Pick<Job, 'id' | 'title' | 'application'> }) {
  const { save, unsave } = useSaveJob(job.id)
  const [confirmOpen, setConfirmOpen] = useState(false)
  const { application } = job

  // Just saved: the server has not answered yet, so there is no id to un-save with.
  const settling = application?.id === PENDING_APPLICATION_ID

  const unsaveNow = () => {
    if (application) unsave.mutate(application)
  }
  const handleClick = () => {
    if (!application) save.mutate()
    else if (application.status === 'SAVED') unsaveNow()
    else setConfirmOpen(true)
  }

  return (
    <div className="flex items-center gap-2">
      {application && <StatusBadge status={application.status} />}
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
            unsaveNow()
          }}
        />
      )}
    </div>
  )
}
