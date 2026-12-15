import { z } from 'zod'
import { APPLIED_DATE_INVALID, NOTES_MAX, notesTooLong } from '@/features/applications/applications-copy'

/** True for `YYYY-MM-DD` that is a real calendar day (not 2026-02-31). */
export function isRealDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
  const date = new Date(`${value}T00:00:00.000Z`)
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value
}

/** The two fields of the form, with the server's limits (docs/API.md "Applications"). The server stays the authority. */
export const applicationFormSchema = z.object({
  notes: z.string().trim().max(NOTES_MAX, notesTooLong),
  appliedAt: z.string().refine((value) => value === '' || isRealDate(value), APPLIED_DATE_INVALID),
})

export type ApplicationFormInput = z.input<typeof applicationFormSchema>
export type ApplicationFormValues = z.output<typeof applicationFormSchema>
