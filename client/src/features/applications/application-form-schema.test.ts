import { describe, expect, it } from 'vitest'
import { applicationFormSchema, isRealDate } from '@/features/applications/application-form-schema'

describe('isRealDate', () => {
  it('accepts a real day', () => {
    expect(isRealDate('2026-12-16')).toBe(true)
    expect(isRealDate('2028-02-29')).toBe(true)
  })

  it('rejects other shapes and days that do not exist', () => {
    for (const bad of ['', '16/12/2026', '2026-12-1', '2026-02-30', '2027-02-29', '2026-13-01', 'tomorrow']) {
      expect(isRealDate(bad), bad).toBe(false)
    }
  })
})

describe('applicationFormSchema', () => {
  it('accepts empty notes and an empty date (both mean "clear")', () => {
    expect(applicationFormSchema.safeParse({ notes: '', appliedAt: '' }).success).toBe(true)
  })

  it('allows exactly 5000 characters of notes and rejects 5001', () => {
    expect(applicationFormSchema.safeParse({ notes: 'a'.repeat(5000), appliedAt: '' }).success).toBe(true)
    const result = applicationFormSchema.safeParse({ notes: 'a'.repeat(5001), appliedAt: '' })
    expect(result.success).toBe(false)
  })

  it('trims notes before counting, like the server', () => {
    const result = applicationFormSchema.safeParse({ notes: `  ${'a'.repeat(5000)}  `, appliedAt: '' })
    expect(result.success && result.data.notes.length).toBe(5000)
  })

  it('rejects a date that is not real', () => {
    expect(applicationFormSchema.safeParse({ notes: '', appliedAt: '2026-02-31' }).success).toBe(false)
  })
})
