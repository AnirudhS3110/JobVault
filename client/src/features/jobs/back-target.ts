import { BACK_TO_EXPLORE, BACK_TO_TRACKER } from '@/features/jobs/jobs-copy'

export interface BackTarget {
  to: string
  label: string
}

/**
 * Where "back" goes from a job page: the page the person came from, with its search and page number, when that was
 * Explore or the tracker; Explore otherwise (a pasted link, a reload that lost the state). Only those two places
 * are accepted, so text in the state can never send someone elsewhere.
 */
export function backTarget(state: unknown): BackTarget {
  const from = typeof state === 'object' && state !== null && 'from' in state ? state.from : undefined
  if (typeof from === 'string') {
    if (from === '/tracker' || from.startsWith('/tracker?')) return { to: from, label: BACK_TO_TRACKER }
    if (from === '/explore' || from.startsWith('/explore?')) return { to: from, label: BACK_TO_EXPLORE }
  }
  return { to: '/explore', label: BACK_TO_EXPLORE }
}
