import { useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { dropRecord } from '@/features/applications/application-cache'
import type { TrackedApplication } from '@/features/applications/application-schemas'
import { deleteApplication } from '@/features/applications/applications-api'
import { REMOVE_FAILED, REMOVED } from '@/features/applications/applications-copy'
import { invalidateTracker, TRACKER_MUTATION } from '@/features/applications/invalidate-tracker'
import { withApplication } from '@/features/jobs/job-cache'
import { jobKeys } from '@/features/jobs/jobs-api'
import { describeError } from '@/lib/describe-error'
import { isApiError } from '@/services/api-error'

/** `DELETE` for one record; a 404 counts as removed (it is gone in another tab, which is what was asked for). */
export async function removeRecord(application: TrackedApplication): Promise<void> {
  try {
    await deleteApplication(application.id)
  } catch (error) {
    if (!(isApiError(error) && error.code === 'NOT_FOUND')) throw error
  }
}

/**
 * Removes a record from the tracker for good. Not optimistic: the person has just confirmed and a wrong guess
 * would bring a deleted card back. A 404 counts as removed (gone in another tab: what was asked for).
 */
export function useRemoveApplication() {
  const queryClient = useQueryClient()

  return useMutation<void, unknown, TrackedApplication>({
    mutationKey: [TRACKER_MUTATION, 'remove'],
    mutationFn: removeRecord,
    onSuccess: (_result, application) => {
      dropRecord(queryClient, application.id)
      queryClient.setQueriesData({ queryKey: jobKeys.all }, (data: unknown) => withApplication(data, application.jobId, null))
      toast.success(REMOVED)
    },
    onError: (error) => {
      toast.error(REMOVE_FAILED, { description: describeError(error) })
    },
    onSettled: () => invalidateTracker(queryClient),
  })
}
