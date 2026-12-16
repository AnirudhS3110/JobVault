import { act, renderHook } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { useTrackerSelection } from '@/features/applications/use-tracker-selection'

describe('useTrackerSelection', () => {
  it('starts with nothing ticked', () => {
    const { result } = renderHook(() => useTrackerSelection(['a', 'b']))
    expect(result.current.count).toBe(0)
    expect(result.current.allSelected).toBe(false)
    expect(result.current.someSelected).toBe(false)
  })

  it('ticks and un-ticks one row, and says when only some are ticked', () => {
    const { result } = renderHook(() => useTrackerSelection(['a', 'b']))

    act(() => result.current.toggle('a'))
    expect(result.current.isSelected('a')).toBe(true)
    expect(result.current.someSelected).toBe(true)
    expect(result.current.allSelected).toBe(false)

    act(() => result.current.toggle('a'))
    expect(result.current.count).toBe(0)
  })

  it('ticks and clears every visible row with the master checkbox', () => {
    const { result } = renderHook(() => useTrackerSelection(['a', 'b', 'c']))

    act(() => result.current.setAll(true))
    expect([...result.current.selectedIds]).toEqual(['a', 'b', 'c'])
    expect(result.current.allSelected).toBe(true)
    expect(result.current.someSelected).toBe(false)

    act(() => result.current.setAll(false))
    expect(result.current.count).toBe(0)
  })

  it('never reports all ticked for an empty table', () => {
    const { result } = renderHook(() => useTrackerSelection([]))
    act(() => result.current.setAll(true))
    expect(result.current.allSelected).toBe(false)
    expect(result.current.count).toBe(0)
  })

  it('un-ticks a row that leaves the table, and does not tick it again when it comes back', () => {
    const { result, rerender } = renderHook(({ ids }) => useTrackerSelection(ids), { initialProps: { ids: ['a', 'b', 'c'] } })
    act(() => result.current.setAll(true))

    rerender({ ids: ['a', 'c'] })
    expect([...result.current.selectedIds]).toEqual(['a', 'c'])

    rerender({ ids: ['a', 'b', 'c'] })
    expect([...result.current.selectedIds]).toEqual(['a', 'c'])
    expect(result.current.isSelected('b')).toBe(false)
  })

  it('clears everything', () => {
    const { result } = renderHook(() => useTrackerSelection(['a', 'b']))
    act(() => result.current.setAll(true))
    act(() => result.current.clear())
    expect(result.current.count).toBe(0)
  })
})
