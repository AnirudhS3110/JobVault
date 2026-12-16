import { Check, ChevronDown, Pencil, Plus, Search, Trash2 } from 'lucide-react'
import { useRef } from 'react'
import { Link } from 'react-router-dom'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Input } from '@/components/ui/input'
import {
  ADD_JOB,
  MANAGE_REMOVE_GROUP,
  MANAGE_SELECTED,
  MANAGE_STATUS,
  REMOVE_ACTION,
  SEARCH_LABEL,
  SEARCH_PLACEHOLDER,
  SELECT_ALL_LABEL,
  selectedCount,
} from '@/features/applications/applications-copy'
import { APPLICATION_STATUSES, APPLICATION_STATUS_LABELS, type ApplicationStatus } from '@/types/application-status'

interface TrackerToolbarProps {
  query: string
  onQueryChange: (query: string) => void
  selectedCount: number
  allSelected: boolean
  someSelected: boolean
  onSelectAll: (checked: boolean) => void
  /** Change the status of every selected row. */
  onMoveSelected: (status: ApplicationStatus) => void
  /** Ask to remove every selected row. `menuButton` is where focus returns if the question is cancelled. */
  onRemoveSelected: (menuButton: HTMLElement | null) => void
  /** A change to several rows is in flight. */
  busy: boolean
}

/**
 * Above the table: search, the master checkbox with how many rows are ticked, Manage selected (once something is
 * ticked) and a way to add a job.
 */
export function TrackerToolbar({
  query,
  onQueryChange,
  selectedCount: count,
  allSelected,
  someSelected,
  onSelectAll,
  onMoveSelected,
  onRemoveSelected,
  busy,
}: TrackerToolbarProps) {
  // The menu item is gone once it is chosen, so the question that follows gives focus back to the menu's own button.
  const manageRef = useRef<HTMLButtonElement>(null)

  return (
    <div className="flex flex-wrap items-center gap-2">
      <div className="relative w-full sm:w-72">
        <Search aria-hidden="true" className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          type="search"
          value={query}
          onChange={(event) => onQueryChange(event.target.value)}
          aria-label={SEARCH_LABEL}
          placeholder={SEARCH_PLACEHOLDER}
          className="pl-8"
        />
      </div>

      <label className="flex h-8 items-center gap-2 rounded-lg border border-border bg-background px-2.5 text-sm">
        <Checkbox
          aria-label={SELECT_ALL_LABEL}
          checked={allSelected ? true : someSelected ? 'indeterminate' : false}
          onCheckedChange={(checked) => onSelectAll(checked === true)}
        />
        <span aria-live="polite">{selectedCount(count)}</span>
      </label>

      {count > 0 && (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button ref={manageRef} disabled={busy}>
              <Check aria-hidden="true" />
              {MANAGE_SELECTED}
              <ChevronDown aria-hidden="true" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start" className="min-w-52">
            <DropdownMenuSub>
              <DropdownMenuSubTrigger>
                <Pencil aria-hidden="true" />
                {MANAGE_STATUS}
              </DropdownMenuSubTrigger>
              <DropdownMenuSubContent>
                {APPLICATION_STATUSES.map((status) => (
                  <DropdownMenuItem key={status} onSelect={() => onMoveSelected(status)}>
                    {APPLICATION_STATUS_LABELS[status]}
                  </DropdownMenuItem>
                ))}
              </DropdownMenuSubContent>
            </DropdownMenuSub>
            <DropdownMenuSeparator />
            <DropdownMenuLabel>{MANAGE_REMOVE_GROUP}</DropdownMenuLabel>
            <DropdownMenuItem variant="destructive" onSelect={() => onRemoveSelected(manageRef.current)}>
              <Trash2 aria-hidden="true" />
              {REMOVE_ACTION}
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      )}

      <Button asChild className="ml-auto">
        <Link to="/jobs/new">
          <Plus aria-hidden="true" />
          {ADD_JOB}
        </Link>
      </Button>
    </div>
  )
}
