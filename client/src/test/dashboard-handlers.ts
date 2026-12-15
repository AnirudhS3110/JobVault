import { http, HttpResponse } from 'msw'
import type { DashboardData } from '@/features/dashboard/dashboard-api'

// Bodies are copied from docs/API.md ("Dashboard").

/** The example of docs/API.md: 8 jobs in the tracker (3 saved, 5 further along). */
export const dashboardNormal: DashboardData = {
  counts: { saved: 3, applications: 5, interviews: 1, jobsContributed: 2 },
  applicationsByStatus: {
    SAVED: 3,
    APPLIED: 2,
    ASSESSMENT: 0,
    INTERVIEW: 1,
    OFFER: 1,
    REJECTED: 1,
    WITHDRAWN: 0,
  },
}

/** A new account: every number is 0. */
export const dashboardZero: DashboardData = {
  counts: { saved: 0, applications: 0, interviews: 0, jobsContributed: 0 },
  applicationsByStatus: { SAVED: 0, APPLIED: 0, ASSESSMENT: 0, INTERVIEW: 0, OFFER: 0, REJECTED: 0, WITHDRAWN: 0 },
}

export function dashboardOk(data: DashboardData = dashboardNormal) {
  return http.get('*/api/dashboard', () => HttpResponse.json({ success: true, data }))
}

/** A 200 whose `data` is not the dashboard shape. */
export function dashboardMalformed(data: unknown = { counts: { saved: 1 } }) {
  return http.get('*/api/dashboard', () => HttpResponse.json({ success: true, data }))
}
