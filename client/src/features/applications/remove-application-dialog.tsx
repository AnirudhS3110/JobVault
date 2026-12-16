import type { RefObject } from 'react'
import { ConfirmDialog } from '@/components/shared/confirm-dialog'
import type { TrackedApplication } from '@/features/applications/application-schemas'
import {
  REMOVE_ACTION,
  REMOVE_CANNOT_SAVE_AGAIN,
  REMOVE_CAN_SAVE_AGAIN,
  REMOVE_TITLE,
} from '@/features/applications/applications-copy'
import { useRemoveApplication } from '@/features/applications/use-remove-application'

interface RemoveApplicationDialogProps {
  /** The record to remove; the dialog is open while this is set. */
  application: TrackedApplication | null
  onClose: () => void
  /** Runs after the server has removed it (the sheet uses it to close). */
  onRemoved?: () => void
  /** Where focus goes when the question is cancelled, if what opened it is gone (a card's menu item). */
  returnFocusRef?: RefObject<HTMLElement | null>
}

/**
 * Asks before a record is deleted for good. A job the person can no longer see (hidden by its poster or removed)
 * cannot be saved again, and the dialog says so: removing its record is the end of it.
 */
export function RemoveApplicationDialog({ application, onClose, onRemoved, returnFocusRef }: RemoveApplicationDialogProps) {
  const remove = useRemoveApplication()
  // Keep the last record while the dialog closes, so its text does not change during the exit.
  const canSaveAgain = application ? application.availability.state === 'AVAILABLE' : true

  return (
    <ConfirmDialog
      open={application !== null}
      onOpenChange={(open) => {
        if (!open) onClose()
      }}
      title={REMOVE_TITLE}
      description={canSaveAgain ? REMOVE_CAN_SAVE_AGAIN : REMOVE_CANNOT_SAVE_AGAIN}
      confirmLabel={REMOVE_ACTION}
      destructive
      returnFocusRef={returnFocusRef}
      isPending={remove.isPending}
      onConfirm={() => {
        if (!application) return
        remove.mutate(application, {
          onSuccess: () => {
            onClose()
            onRemoved?.()
          },
        })
      }}
    />
  )
}
