import { useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { storeRecord } from '@/features/applications/application-cache'
import type { TrackedApplication } from '@/features/applications/application-schemas'
import { patchApplication, type ApplicationChanges } from '@/features/applications/applications-api'
import { CHANGES_SAVED, SAVE_FAILED } from '@/features/applications/applications-copy'
import { invalidateTracker, TRACKER_MUTATION } from '@/features/applications/invalidate-tracker'
import { describeError } from '@/lib/describe-error'
import { isApiError } from '@/services/api-error'

/**
 * Saves the notes and applied date of one record. Not optimistic: the form stays open with its own text until
 * the server has accepted it. A field error from the server (`VALIDATION_ERROR`) is for the form to show next to
 * the field, so it gets no toast; any other failure does.
 */
export function useUpdateApplication(id: string) {
  const queryClient = useQueryClient()

  return useMutation<TrackedApplication, unknown, ApplicationChanges>({
    mutationKey: [TRACKER_MUTATION, 'update', id],
    mutationFn: (changes) => patchApplication(id, changes),
    onSuccess: (record) => {
      storeRecord(queryClient, record)
      toast.success(CHANGES_SAVED)
    },
    onError: (error) => {
      if (isApiError(error) && error.code === 'VALIDATION_ERROR') return
      toast.error(SAVE_FAILED, { description: describeError(error) })
    },
    onSettled: () => invalidateTracker(queryClient),
  })
}
