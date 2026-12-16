import { ConfirmDialog } from '@/components/shared/confirm-dialog'
import {
  MAKE_PRIVATE,
  MAKE_PRIVATE_DESCRIPTION,
  MAKE_PUBLIC,
  MAKE_PUBLIC_DESCRIPTION,
  makePrivateTitle,
  makePublicTitle,
} from '@/features/contributions/contributions-copy'
import type { Visibility } from '@/types/visibility'

interface VisibilityConfirmDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  jobTitle: string
  /** The visibility the job would get. */
  target: Visibility
  isPending?: boolean
  onConfirm: () => void
}

/**
 * Asks before who can see a job changes, in either direction, and says what that does to other people: going private
 * makes people who track it see "hidden by the poster"; going public puts it in front of everyone who is signed in.
 */
export function VisibilityConfirmDialog({ open, onOpenChange, jobTitle, target, isPending, onConfirm }: VisibilityConfirmDialogProps) {
  const toPrivate = target === 'PRIVATE'
  return (
    <ConfirmDialog
      open={open}
      onOpenChange={onOpenChange}
      title={toPrivate ? makePrivateTitle(jobTitle) : makePublicTitle(jobTitle)}
      description={toPrivate ? MAKE_PRIVATE_DESCRIPTION : MAKE_PUBLIC_DESCRIPTION}
      confirmLabel={toPrivate ? MAKE_PRIVATE : MAKE_PUBLIC}
      isPending={isPending}
      onConfirm={onConfirm}
    />
  )
}
