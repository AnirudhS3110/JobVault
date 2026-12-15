const dateFormat = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' })

/**
 * "31 Jan 2027". Dates are read in UTC: a closing date is stored as midnight UTC and must show the same day
 * everywhere. Returns an empty string for text that is not a date, so a bad value never crashes a render.
 */
export function formatDate(iso: string): string {
  const date = new Date(iso)
  return Number.isNaN(date.getTime()) ? '' : dateFormat.format(date)
}
