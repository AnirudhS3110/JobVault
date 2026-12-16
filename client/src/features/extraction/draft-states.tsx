import { CircleCheck, Clock, Trash2 } from 'lucide-react'
import { Link } from 'react-router-dom'
import { EmptyState } from '@/components/shared/empty-state'
import { Button } from '@/components/ui/button'
import {
  ALREADY_ADDED_BODY,
  ALREADY_ADDED_TITLE,
  DELETED_BODY,
  DELETED_TITLE,
  ENTER_BY_HAND,
  EXPIRED_BODY,
  EXPIRED_TITLE,
  START_AGAIN,
  VIEW_JOB,
} from '@/features/extraction/extraction-copy'

const PANEL = 'max-w-2xl sm:items-start sm:text-left'

interface StartAgainProps {
  onStartAgain: () => void
  onEnterByHand: () => void
}

function StartAgainActions({ onStartAgain, onEnterByHand }: StartAgainProps) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <Button type="button" onClick={onStartAgain}>
        {START_AGAIN}
      </Button>
      <Button type="button" variant="outline" onClick={onEnterByHand}>
        {ENTER_BY_HAND}
      </Button>
    </div>
  )
}

/** The draft is gone: past its 24 hours, never the person's, or not a task id at all. The server does not say which. */
export function ExpiredDraft(props: StartAgainProps) {
  return <EmptyState icon={Clock} title={EXPIRED_TITLE} description={EXPIRED_BODY} className={PANEL} action={<StartAgainActions {...props} />} />
}

/** The draft was saved as a job and that job has since been deleted: a draft can be saved only once. */
export function DeletedDraft(props: StartAgainProps) {
  return <EmptyState icon={Trash2} title={DELETED_TITLE} description={DELETED_BODY} className={PANEL} action={<StartAgainActions {...props} />} />
}

/** Opening a draft that was already saved (the back button after adding it): the job, not a second form. */
export function AlreadyAdded({ jobId }: { jobId: string }) {
  return (
    <EmptyState
      icon={CircleCheck}
      title={ALREADY_ADDED_TITLE}
      description={ALREADY_ADDED_BODY}
      className={PANEL}
      action={
        <Button asChild>
          <Link to={`/jobs/${jobId}`}>{VIEW_JOB}</Link>
        </Button>
      }
    />
  )
}
