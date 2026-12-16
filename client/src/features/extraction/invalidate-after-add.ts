import type { QueryClient } from '@tanstack/react-query'
import { dashboardKeys } from '@/features/dashboard/dashboard-api'
import { jobKeys } from '@/features/jobs/jobs-api'

/** A new job changes Explore, My contributions and the dashboard's "jobs contributed" (docs/FRONTEND_ROADMAP.md section 3). */
export function invalidateAfterJobAdded(queryClient: QueryClient): void {
  void queryClient.invalidateQueries({ queryKey: jobKeys.all })
  void queryClient.invalidateQueries({ queryKey: dashboardKeys.all })
}
