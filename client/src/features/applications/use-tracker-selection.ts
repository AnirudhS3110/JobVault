import { useCallback, useState } from 'react'

export interface TrackerSelection {
  /** The ticked rows that are still in the table. */
  selectedIds: ReadonlySet<string>
  count: number
  /** Every visible row is ticked (false for an empty table). */
  allSelected: boolean
  /** Some, but not all, visible rows are ticked: the master checkbox is "mixed". */
  someSelected: boolean
  isSelected: (id: string) => boolean
  toggle: (id: string) => void
  /** The master checkbox: tick every visible row, or clear them all. */
  setAll: (checked: boolean) => void
  clear: () => void
}

/**
 * Which rows of the table are ticked. A row that leaves the table (moved, removed, or hidden by the filter or the
 * search) is un-ticked at once, so an action on "the selection" can never reach a row nobody can see.
 */
export function useTrackerSelection(visibleIds: readonly string[]): TrackerSelection {
  const [stored, setStored] = useState<ReadonlySet<string>>(() => new Set())

  const visible = new Set(visibleIds)
  const selectedIds = new Set([...stored].filter((id) => visible.has(id)))
  // Adjusting state while rendering is the supported way to derive it from props: React re-renders at once.
  if (selectedIds.size !== stored.size) setStored(selectedIds)

  const toggle = useCallback((id: string) => {
    setStored((current) => {
      const next = new Set(current)
      if (!next.delete(id)) next.add(id)
      return next
    })
  }, [])
  const clear = useCallback(() => setStored(new Set()), [])
  const setAll = (checked: boolean) => setStored(checked ? new Set(visibleIds) : new Set())

  return {
    selectedIds,
    count: selectedIds.size,
    allSelected: visibleIds.length > 0 && selectedIds.size === visibleIds.length,
    someSelected: selectedIds.size > 0 && selectedIds.size < visibleIds.length,
    isSelected: (id) => selectedIds.has(id),
    toggle,
    setAll,
    clear,
  }
}
