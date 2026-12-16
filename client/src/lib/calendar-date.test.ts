import { describe, expect, it } from 'vitest'
import { isCalendarDate, toDateInputValue } from '@/lib/calendar-date'

describe('isCalendarDate', () => {
  it('accepts real days, including a leap day', () => {
    expect(isCalendarDate('2027-01-31')).toBe(true)
    expect(isCalendarDate('2028-02-29')).toBe(true)
  })

  it('rejects days that do not exist and other shapes', () => {
    expect(isCalendarDate('2027-02-29')).toBe(false)
    expect(isCalendarDate('2026-02-31')).toBe(false)
    expect(isCalendarDate('2026-13-01')).toBe(false)
    expect(isCalendarDate('31/01/2027')).toBe(false)
    expect(isCalendarDate('2027-1-5')).toBe(false)
    expect(isCalendarDate('')).toBe(false)
  })
})

describe('toDateInputValue', () => {
  it('reads an ISO date in UTC', () => {
    expect(toDateInputValue('2027-01-31T00:00:00.000Z')).toBe('2027-01-31')
    expect(toDateInputValue('2027-01-31T23:59:59.000Z')).toBe('2027-01-31')
  })

  it('is empty for none and for text that is not a date', () => {
    expect(toDateInputValue(null)).toBe('')
    expect(toDateInputValue(undefined)).toBe('')
    expect(toDateInputValue('soon')).toBe('')
  })
})
