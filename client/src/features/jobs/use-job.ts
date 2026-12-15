import { useQuery } from '@tanstack/react-query'
import { fetchJob, isJobId, jobKeys } from '@/features/jobs/jobs-api'

/** One job with its full description. A malformed id is never requested. */
export function useJob(id: string) {
  const valid = isJobId(id)
  return useQuery({
    queryKey: jobKeys.detail(id),
    queryFn: ({ signal }) => fetchJob(id, signal),
    enabled: valid,
  })
}
