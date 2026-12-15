import { useQuery } from '@tanstack/react-query'
import { dashboardKeys, fetchDashboard } from '@/features/dashboard/dashboard-api'

/** The caller's summary numbers. Goes through TanStack Query so a 401 reaches the global handler (docs/DECISIONS.md N1). */
export function useDashboard() {
  return useQuery({ queryKey: dashboardKeys.all, queryFn: fetchDashboard })
}
