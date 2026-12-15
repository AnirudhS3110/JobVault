import { useQuery } from '@tanstack/react-query'
import { useMemo, type ReactNode } from 'react'
import { authKeys, fetchCurrentUser } from '@/features/auth/auth-api'
import { AuthContext, type AuthState } from '@/features/auth/auth-context'

/**
 * Exposes the session to the route tree. The session itself lives in TanStack Query
 * (`['auth','me']`, `AuthUser | null`), so there is one copy of it: logout and the global 401
 * handler change it with `endSession` and every guard follows (docs/DECISIONS.md N2).
 */
export function AuthProvider({ children }: { children: ReactNode }) {
  const query = useQuery({ queryKey: authKeys.me, queryFn: fetchCurrentUser })
  const { data, isError, error, refetch } = query

  const state = useMemo<AuthState>(() => {
    // A known answer wins over a failed background refresh: a blip must not sign anybody out.
    if (data) return { status: 'authenticated', user: data }
    if (data === null) return { status: 'unauthenticated' }
    if (isError) {
      return {
        status: 'error',
        error,
        retry: () => {
          void refetch()
        },
      }
    }
    return { status: 'loading' }
  }, [data, isError, error, refetch])

  return <AuthContext.Provider value={state}>{children}</AuthContext.Provider>
}
