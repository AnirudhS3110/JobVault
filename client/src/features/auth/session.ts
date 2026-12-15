import type { Query, QueryClient } from '@tanstack/react-query'
import { authKeys } from '@/features/auth/auth-api'

function isNotAuthQuery(query: Query): boolean {
  return query.queryKey[0] !== authKeys.all[0]
}

/**
 * Ends the signed-in state in the cache: drops every other user's-data query (so nothing from the
 * old session can show up for the next one) and records "signed out" for the session query. The
 * route guards react to that value and send the user to /login. Used after logout and when the
 * server rejects the session (docs/DECISIONS.md N1, N6).
 */
export function endSession(queryClient: QueryClient): void {
  void queryClient.cancelQueries({ predicate: isNotAuthQuery })
  queryClient.removeQueries({ predicate: isNotAuthQuery })
  queryClient.setQueryData(authKeys.me, null)
}
