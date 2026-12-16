import { ChevronDown, EllipsisVertical, Trash2 } from 'lucide-react'
import { useRef } from 'react'
import { StatusBadge } from '@/components/shared/status-badge'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { REMOVE_ACTION, STATUS_MENU_TITLE, moveMenuLabel } from '@/features/applications/applications-copy'
import { APPLICATION_STATUSES, APPLICATION_STATUS_LABELS, type ApplicationStatus } from '@/types/application-status'

interface StatusMenuProps {
  status: ApplicationStatus
  /** What the record is called, for the button's accessible name. */
  name: string
  onMove: (status: ApplicationStatus) => void
  /**
   * Gets the menu's own button: choosing this item closes the menu and the item is gone, so whatever asks "are you
   * sure?" next needs the button to give focus back to.
   */
  onRemove?: (menuButton: HTMLElement | null) => void
  disabled?: boolean
  /** `icon`: the three dots on a card. `field`: the current status as a button, for the sheet. */
  variant: 'icon' | 'field'
}

/**
 * The way to change a status without dragging: the same seven statuses, by keyboard, mouse or touch. The
 * current status is checked. Choosing it again does nothing.
 */
export function StatusMenu({ status, name, onMove, onRemove, disabled = false, variant }: StatusMenuProps) {
  const label = variant === 'icon' ? moveMenuLabel(name) : `Status: ${APPLICATION_STATUS_LABELS[status]}. Change status`
  const triggerRef = useRef<HTMLButtonElement>(null)

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        {variant === 'icon' ? (
          <Button ref={triggerRef} variant="ghost" size="icon-sm" aria-label={label} disabled={disabled}>
            <EllipsisVertical aria-hidden="true" />
          </Button>
        ) : (
          <Button ref={triggerRef} variant="outline" aria-label={label} disabled={disabled} className="h-9 w-full justify-between gap-2 px-2">
            <StatusBadge status={status} />
            <ChevronDown aria-hidden="true" />
          </Button>
        )}
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="min-w-48">
        <DropdownMenuLabel>{STATUS_MENU_TITLE}</DropdownMenuLabel>
        <DropdownMenuRadioGroup
          value={status}
          onValueChange={(next) => {
            if (next !== status) onMove(next as ApplicationStatus)
          }}
        >
          {APPLICATION_STATUSES.map((option) => (
            <DropdownMenuRadioItem key={option} value={option}>
              {APPLICATION_STATUS_LABELS[option]}
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
        {onRemove && (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuItem variant="destructive" onSelect={() => onRemove(triggerRef.current)}>
              <Trash2 aria-hidden="true" />
              {REMOVE_ACTION}
            </DropdownMenuItem>
          </>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
