import { useMutation, useQueryClient } from '@tanstack/react-query'
import { createExtraction, extractionKeys } from '@/features/extraction/add-job-api'

/**
 * `POST /api/extractions`. The task that comes back is put in the cache under its own key, so the progress screen
 * has something to show before the first poll answers. Failures are shown on the page (they are about the link the
 * person typed), not as toasts.
 */
export function useStartExtraction() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (url: string) => createExtraction(url),
    onSuccess: (task) => {
      queryClient.setQueryData(extractionKeys.detail(task.id), task)
    },
  })
}
