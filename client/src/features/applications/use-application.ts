import { useQuery, useQueryClient } from '@tanstack/react-query'
import type { TrackedApplication } from '@/features/applications/application-schemas'
import { findCachedRecord } from '@/features/applications/application-cache'
import { applicationKeys, fetchApplication, isApplicationId } from '@/features/applications/applications-api'

/** One record with the full job, for the detail sheet. The board's copy shows at once while this loads. */
export function useApplication(id: string) {
  const queryClient = useQueryClient()
  return useQuery<TrackedApplication>({
    queryKey: applicationKeys.detail(id),
    queryFn: ({ signal }) => fetchApplication(id, signal),
    enabled: isApplicationId(id),
    placeholderData: () => findCachedRecord(queryClient, id),
  })
}
