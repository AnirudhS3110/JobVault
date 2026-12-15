import { QueryClient } from '@tanstack/react-query'
import { isApiError } from '@/services/api-error'

const MAX_QUERY_RETRIES = 2

/** Retry transient failures only: a 4xx answer (401, 404, 409, ...) would be the same next time. */
function shouldRetryQuery(failureCount: number, error: unknown): boolean {
  if (isApiError(error) && error.isClientError) return false
  return failureCount < MAX_QUERY_RETRIES
}

/** A factory, not a singleton, so every test and the app each get their own cache. */
export function createQueryClient(): QueryClient {
  return new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 30_000,
        refetchOnWindowFocus: false,
        retry: shouldRetryQuery,
      },
      // A repeated mutation could create or delete twice; the user retries on purpose instead.
      mutations: { retry: false },
    },
  })
}
