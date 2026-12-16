import { useQuery } from '@tanstack/react-query'
import { extractionKeys, fetchExtraction, isExtractionId } from '@/features/extraction/add-job-api'
import { isFinished } from '@/features/extraction/extraction-schemas'
import { pollDelay } from '@/features/extraction/poll-delay'

/**
 * One task, checked again every couple of seconds until it finishes (docs/ARCHITECTURE.md section 8: polling, no
 * WebSockets). The pause grows gently (`pollDelay`), stops at COMPLETED or FAILED, pauses while the tab is hidden
 * and ends when the page is left. Nothing is requested for an id that could not be one (the server would answer 400).
 * `staleTime` is 0 so coming back to a page always looks again instead of showing a copy up to 30 s old.
 */
export function useExtractionTask(id: string) {
  return useQuery({
    queryKey: extractionKeys.detail(id),
    queryFn: ({ signal }) => fetchExtraction(id, signal),
    enabled: isExtractionId(id),
    staleTime: 0,
    refetchInterval: (query) => {
      const task = query.state.data
      if (!task || isFinished(task)) return false
      return pollDelay(query.state.dataUpdateCount)
    },
  })
}
