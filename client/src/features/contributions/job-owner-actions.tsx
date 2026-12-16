import { Ellipsis, Pencil, Trash2 } from 'lucide-react'
import { useRef, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import {
  DELETE,
  EDIT,
  MADE_PRIVATE,
  MADE_PUBLIC,
  MAKE_PRIVATE,
  MAKE_PUBLIC,
  VISIBILITY_FAILED,
  editLabel,
  makePrivateLabel,
  makePublicLabel,
  moreActionsLabel,
} from '@/features/contributions/contributions-copy'
import { DeleteJobDialog } from '@/features/contributions/delete-job-dialog'
import { useUpdateJob } from '@/features/contributions/use-update-job'
import { VisibilityConfirmDialog } from '@/features/contributions/visibility-confirm-dialog'
import type { Job } from '@/features/jobs/job-schemas'

interface JobOwnerActionsProps {
  job: Pick<Job, 'id' | 'title' | 'visibility'>
  /** Runs once the job has been deleted (the job page leaves for the list). */
  onDeleted?: () => void
}

/**
 * What the creator can do with one of their jobs: edit it, make it private or public, or delete it. Shown only to the
 * creator (`isOwner`). Changing who can see it and deleting both ask first and say what other people will see.
 * Used by the rows of My Contributions and by the job page.
 */
export function JobOwnerActions({ job, onDeleted }: JobOwnerActionsProps) {
  const location = useLocation()
  const update = useUpdateJob(job.id)
  const [visibilityOpen, setVisibilityOpen] = useState(false)
  const [deleteOpen, setDeleteOpen] = useState(false)
  const menuButtonRef = useRef<HTMLButtonElement>(null)
  const target = job.visibility === 'PUBLIC' ? 'PRIVATE' : 'PUBLIC'
  const toPrivate = target === 'PRIVATE'

  const changeVisibility = () =>
    update.mutate(
      { changes: { visibility: target }, message: toPrivate ? MADE_PRIVATE : MADE_PUBLIC, failure: VISIBILITY_FAILED },
      { onSuccess: () => setVisibilityOpen(false) },
    )

  return (
    <div className="flex flex-wrap items-center gap-2">
      <Button asChild variant="outline" size="sm">
        <Link
          to={`/contributions/${job.id}/edit`}
          state={{ from: `${location.pathname}${location.search}` }}
          aria-label={editLabel(job.title)}
        >
          <Pencil aria-hidden="true" data-icon="inline-start" />
          {EDIT}
        </Link>
      </Button>
      <Button
        type="button"
        variant="outline"
        size="sm"
        aria-label={toPrivate ? makePrivateLabel(job.title) : makePublicLabel(job.title)}
        disabled={update.isPending}
        onClick={() => setVisibilityOpen(true)}
      >
        {toPrivate ? MAKE_PRIVATE : MAKE_PUBLIC}
      </Button>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button ref={menuButtonRef} type="button" variant="ghost" size="icon-sm" aria-label={moreActionsLabel(job.title)}>
            <Ellipsis aria-hidden="true" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuItem variant="destructive" onSelect={() => setDeleteOpen(true)}>
            <Trash2 aria-hidden="true" />
            {DELETE}
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      <VisibilityConfirmDialog
        open={visibilityOpen}
        onOpenChange={setVisibilityOpen}
        jobTitle={job.title}
        target={target}
        isPending={update.isPending}
        onConfirm={changeVisibility}
      />
      <DeleteJobDialog
        job={job}
        open={deleteOpen}
        onOpenChange={setDeleteOpen}
        onDeleted={onDeleted}
        returnFocusRef={menuButtonRef}
      />
    </div>
  )
}
