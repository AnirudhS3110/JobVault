import { useContext } from 'react'
import { AuthContext, type AuthState } from '@/features/auth/auth-context'
import type { AuthUser } from '@/features/auth/auth-types'

export function useAuth(): AuthState {
  const state = useContext(AuthContext)
  if (!state) throw new Error('useAuth must be used inside <AuthProvider>')
  return state
}

/** For pages behind `ProtectedRoute`, where a signed-in user is guaranteed. */
export function useAuthenticatedUser(): AuthUser {
  const state = useAuth()
  if (state.status !== 'authenticated') throw new Error('useAuthenticatedUser must be used behind <ProtectedRoute>')
  return state.user
}
