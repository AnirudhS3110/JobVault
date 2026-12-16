import { useLayoutEffect, useRef, type ReactNode, type RefObject } from 'react'
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import { Button } from '@/components/ui/button'

interface ConfirmDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: string
  description: ReactNode
  confirmLabel: string
  cancelLabel?: string
  /** Styles the confirm button as a destructive action. */
  destructive?: boolean
  /** Content between the description and the buttons, for example a choice the person has to make first. */
  children?: ReactNode
  /** Keeps the confirm button disabled, for example until the person has chosen. Cancel stays available. */
  confirmDisabled?: boolean
  /**
   * Where focus goes when the dialog closes, for a dialog opened from a menu item: the item is gone by then, so the
   * element that had focus when it opened cannot take it back. Defaults to that element.
   */
  returnFocusRef?: RefObject<HTMLElement | null>
  /** A wider panel, for a dialog that carries a choice. */
  wide?: boolean
  /** While true both buttons are disabled and the dialog cannot be dismissed. */
  isPending?: boolean
  /** Runs when the user confirms. The caller closes the dialog on success, so a failure can keep it open. */
  onConfirm: () => void
}

/**
 * Asks before something that cannot be undone. Built on an alert dialog: focus starts on Cancel, Tab stays
 * inside, Escape cancels, and focus returns to what opened it.
 */
export function ConfirmDialog({
  open,
  onOpenChange,
  title,
  description,
  children,
  confirmDisabled = false,
  wide = false,
  returnFocusRef,
  confirmLabel,
  cancelLabel = 'Cancel',
  destructive = false,
  isPending = false,
  onConfirm,
}: ConfirmDialogProps) {
  // Radix returns focus only to an <AlertDialogTrigger>. This dialog is controlled (opened from a button or a
  // menu item), so remember what had focus when it opened. A layout effect runs before Radix moves focus inside.
  const openerRef = useRef<HTMLElement | null>(null)
  useLayoutEffect(() => {
    if (open && document.activeElement instanceof HTMLElement) openerRef.current = document.activeElement
  }, [open])

  const handleOpenChange = (next: boolean) => {
    if (isPending) return
    onOpenChange(next)
  }

  return (
    <AlertDialog open={open} onOpenChange={handleOpenChange}>
      <AlertDialogContent
        className={wide ? 'data-[size=default]:sm:max-w-md' : undefined}
        onCloseAutoFocus={(event) => {
          event.preventDefault()
          const target = returnFocusRef?.current ?? openerRef.current
          target?.focus()
        }}
      >
        <AlertDialogHeader>
          <AlertDialogTitle className="font-sans">{title}</AlertDialogTitle>
          <AlertDialogDescription>{description}</AlertDialogDescription>
        </AlertDialogHeader>
        {children}
        <AlertDialogFooter>
          <AlertDialogCancel disabled={isPending}>{cancelLabel}</AlertDialogCancel>
          {/* A plain button, not AlertDialogAction: that one closes the dialog by itself before the caller knows the outcome. */}
          <Button variant={destructive ? 'destructive' : 'default'} disabled={isPending || confirmDisabled} onClick={onConfirm}>
            {confirmLabel}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
