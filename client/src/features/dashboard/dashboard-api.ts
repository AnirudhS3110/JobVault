import { z } from 'zod'
import { apiGet } from '@/services/api-client'
import { ApiError } from '@/services/api-error'
import { APPLICATION_STATUSES } from '@/types/application-status'

/** Query keys of the dashboard. Later stages invalidate `dashboardKeys.all` after they change applications or jobs. */
export const dashboardKeys = {
  all: ['dashboard'] as const,
}

const count = z.number().int().nonnegative()

/**
 * The body of `GET /api/dashboard` (docs/API.md "Dashboard"). Unlike most calls, the answer is checked at
 * run time: a body of the wrong shape would otherwise crash the page while rendering, and the error boundary
 * (U3) would replace the whole page instead of showing a retry (docs/DECISIONS.md P5). Unknown extra fields are ignored.
 */
const dashboardSchema = z.object({
  counts: z.object({
    saved: count,
    applications: count,
    interviews: count,
    jobsContributed: count,
  }),
  // One count for each of the seven statuses; a missing status is a malformed answer, not a zero.
  applicationsByStatus: z.record(z.enum(APPLICATION_STATUSES), count),
})

export type DashboardData = z.infer<typeof dashboardSchema>

const MALFORMED_MESSAGE = 'The server sent an unexpected response. Please try again.'

export async function fetchDashboard(): Promise<DashboardData> {
  const body = await apiGet<unknown>('/dashboard')
  const parsed = dashboardSchema.safeParse(body)
  if (!parsed.success) {
    throw new ApiError({ status: 200, code: 'INVALID_RESPONSE', message: MALFORMED_MESSAGE })
  }
  return parsed.data
}
