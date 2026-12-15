import { describe, expect, it } from 'vitest'
import { formatDate } from '@/lib/format-date'

describe('formatDate', () => {
  it('shows a stored UTC date as the same day', () => {
    expect(formatDate('2027-01-31T00:00:00.000Z')).toBe('31 Jan 2027')
  })

  it('returns an empty string for text that is not a date', () => {
    expect(formatDate('soon')).toBe('')
    expect(formatDate('')).toBe('')
  })
})
