import { useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { createJob } from '@/features/extraction/add-job-api'
import { ADD_FAILED, JOB_ADDED } from '@/features/extraction/extraction-copy'
import { invalidateAfterJobAdded } from '@/features/extraction/invalidate-after-add'
import { toCreatePayload } from '@/features/extraction/job-payload'
import type { JobFormValues } from '@/features/jobs/job-form-schema'
import { describeError } from '@/lib/describe-error'
import { isApiError } from '@/services/api-error'

/**
 * A job typed in by hand: `POST /api/jobs`. A `VALIDATION_ERROR` is shown by the form next to the fields it names, so
 * only other failures are a toast.
 */
export function useCreateJob() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (values: JobFormValues) => createJob(toCreatePayload(values)),
    onSuccess: () => toast.success(JOB_ADDED),
    onError: (error) => {
      if (isApiError(error) && error.code === 'VALIDATION_ERROR') return
      toast.error(ADD_FAILED, { description: describeError(error) })
    },
    onSettled: () => invalidateAfterJobAdded(queryClient),
  })
}
