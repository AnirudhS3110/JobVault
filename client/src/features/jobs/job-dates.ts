import { formatDate } from '@/lib/format-date'

/** The closing date as text, and whether it has passed. `null` when the job has no (readable) closing date. */
export function closingInfo(closingDate: string | null | undefined, now: number = Date.now()): { date: string; closed: boolean } | null {
  if (!closingDate) return null
  const date = formatDate(closingDate)
  return date ? { date, closed: new Date(closingDate).getTime() < now } : null
}

/** "Closes 31 Jan 2027" or "Closed 31 Jan 2020"; empty when there is no closing date. */
export function closingLabel(closingDate: string | null | undefined, now?: number): string {
  const info = closingInfo(closingDate, now)
  return info ? `${info.closed ? 'Closed' : 'Closes'} ${info.date}` : ''
}
