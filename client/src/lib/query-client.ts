import { MutationCache, QueryCache, QueryClient } from '@tanstack/react-query'
import { isApiError } from '@/services/api-error'

const MAX_QUERY_RETRIES = 2

/** Retry transient failures only: a 4xx answer (401, 404, 409, ...) would be the same next time. */
function shouldRetryQuery(failureCount: number, error: unknown): boolean {
  if (isApiError(error) && error.isClientError) return false
  return failureCount < MAX_QUERY_RETRIES
}

/**
 * The server said "no valid session" (docs/API.md section 1: 401 UNAUTHORIZED). The code is checked
 * as well as the status, so a 401 that did not come from our API (a proxy's HTML page becomes
 * INVALID_RESPONSE) never signs anybody out.
 */
function isSessionRejected(error: unknown): boolean {
  return isApiError(error) && error.status === 401 && error.code === 'UNAUTHORIZED'
}

interface QueryClientOptions {
  /** Called once for every query or mutation the server rejects with 401 UNAUTHORIZED. */
  onUnauthorized?: (queryClient: QueryClient) => void
}

/** A factory, not a singleton, so every test and the app each get their own cache. */
export function createQueryClient({ onUnauthorized }: QueryClientOptions = {}): QueryClient {
  const handleError = (error: unknown): void => {
    if (isSessionRejected(error)) onUnauthorized?.(queryClient)
  }

  const queryClient: QueryClient = new QueryClient({
    queryCache: new QueryCache({ onError: handleError }),
    mutationCache: new MutationCache({ onError: handleError }),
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
  return queryClient
}
