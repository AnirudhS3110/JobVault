import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { contributionKeys, fetchMyJobs, type ContributionParams } from '@/features/contributions/contributions-api'

/** One page of the person's own jobs. While the next page loads, the previous one stays on screen. */
export function useMyJobs(params: ContributionParams) {
  return useQuery({
    queryKey: contributionKeys.list(params),
    queryFn: ({ signal }) => fetchMyJobs(params, signal),
    placeholderData: keepPreviousData,
  })
}
