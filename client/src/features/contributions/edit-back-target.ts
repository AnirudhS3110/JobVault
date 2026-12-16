import { BACK_TO_JOB } from '@/features/contributions/contributions-copy'
import { BACK_TO_CONTRIBUTIONS } from '@/features/jobs/jobs-copy'

export interface EditBackTarget {
  to: string
  label: string
}

/**
 * Where "back" goes from the edit page: the list with its search, filter and page, or the job page the person came
 * from. Only those two places are accepted, so text in the router state can never send someone elsewhere. A pasted
 * link or a reload that lost the state goes to the list.
 */
export function editBackTarget(state: unknown, jobId: string): EditBackTarget {
  const from = typeof state === 'object' && state !== null && 'from' in state ? state.from : undefined
  if (typeof from === 'string') {
    if (from === '/contributions' || from.startsWith('/contributions?')) return { to: from, label: BACK_TO_CONTRIBUTIONS }
    if (from === `/jobs/${jobId}`) return { to: from, label: BACK_TO_JOB }
  }
  return { to: '/contributions', label: BACK_TO_CONTRIBUTIONS }
}
