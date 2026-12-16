import { screen, within } from '@testing-library/react'

// `hidden: true` everywhere: while the record sheet is open the page behind it is hidden from assistive technology
// (and so from role queries), but it is still on screen and still has to be right.
const HIDDEN = { hidden: true } as const

const titleOf = (row: HTMLElement): string => within(row).getByRole('rowheader', HIDDEN).textContent ?? ''

/** The body rows of the tracker table (the header row has no row header). */
export const tableRows = (): HTMLElement[] => screen.queryAllByRole('row', HIDDEN).filter((row) => within(row).queryByRole('rowheader', HIDDEN))

/** The row of one job, by its title. */
export const rowOf = (title: string): HTMLElement => {
  const row = tableRows().find((candidate) => titleOf(candidate) === title)
  if (!row) throw new Error(`No row for "${title}"`)
  return row
}

const statusOf = (row: HTMLElement) => row.querySelector('[data-status]')?.textContent

/** Titles of the rows whose status is `label` ("Saved", "Applied" ...), in the order the table shows them. */
export const titlesIn = (label: string): string[] => tableRows().filter((row) => statusOf(row) === label).map(titleOf)

/** Titles of every row, in the order the table shows them. */
export const allTitles = (): string[] => tableRows().map(titleOf)
