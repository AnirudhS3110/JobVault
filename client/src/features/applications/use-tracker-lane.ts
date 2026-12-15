import { useInfiniteQuery } from '@tanstack/react-query'
import { laneRecords, type LaneData } from '@/features/applications/application-cache'
import { applicationKeys, fetchApplicationsPage } from '@/features/applications/applications-api'
import type { ApplicationStatus } from '@/types/application-status'

/**
 * One lane of the board: the records with one status, newest status change first, 100 per request.
 * "Show more" loads the next page. Refetching reloads every loaded page in order, so a record that moved
 * lanes meanwhile cannot leave a gap or a duplicate (the page boundary shifts, the reload realigns it).
 */
export function useTrackerLane(status: ApplicationStatus) {
  return useInfiniteQuery({
    queryKey: applicationKeys.lane(status),
    queryFn: ({ pageParam, signal }) => fetchApplicationsPage(status, pageParam, signal),
    initialPageParam: 1,
    getNextPageParam: (last) => (last.pagination.page < last.pagination.totalPages ? last.pagination.page + 1 : undefined),
    select: (data: LaneData) => ({
      records: laneRecords(data),
      total: data.pages.at(-1)?.pagination.total ?? 0,
    }),
  })
}
