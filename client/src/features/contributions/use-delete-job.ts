import { useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { deleteJob, type DeletionReason } from '@/features/contributions/contributions-api'
import { DELETE_FAILED, MARKED_FAKE, REMOVED } from '@/features/contributions/contributions-copy'
import { invalidateJobChange } from '@/features/contributions/invalidate-job-change'
import { jobKeys } from '@/features/jobs/jobs-api'
import { describeError } from '@/lib/describe-error'
import { isApiError } from '@/services/api-error'

export interface JobDeletion {
  id: string
  reason: DeletionReason
}

/**
 * Deletes a job for everyone, with the reason the creator gives (people who track it are told). Not optimistic. A 404
 * counts as removed: it is already gone, which is what was asked for. Runs in the mutation options so it completes
 * even if the page that started it has been left.
 */
export function useDeleteJob() {
  const queryClient = useQueryClient()

  return useMutation<void, unknown, JobDeletion>({
    mutationKey: ['jobs', 'delete'],
    mutationFn: async ({ id, reason }) => {
      try {
        await deleteJob(id, reason)
      } catch (error) {
        if (!(isApiError(error) && error.code === 'NOT_FOUND')) throw error
      }
    },
    onSuccess: (_result, { id, reason }) => {
      // The page of a deleted job is gone: dropping it keeps the reload below from asking for it and getting a 404.
      queryClient.removeQueries({ queryKey: jobKeys.detail(id), exact: true })
      toast.success(reason === 'FAKE_OR_MISLEADING' ? MARKED_FAKE : REMOVED)
    },
    onError: (error) => {
      toast.error(DELETE_FAILED, { description: describeError(error) })
    },
    onSettled: () => invalidateJobChange(queryClient),
  })
}
