import { createContext } from 'react'
import type { AuthUser } from '@/features/auth/auth-types'

/**
 * What the app knows about the session (docs/DECISIONS.md N2). `error` means the server could not
 * be asked (network, 5xx): it is not "signed out", so it is never turned into a redirect to /login.
 */
export type AuthState =
  | { status: 'loading' }
  | { status: 'authenticated'; user: AuthUser }
  | { status: 'unauthenticated' }
  | { status: 'error'; error: Error; retry: () => void }

export const AuthContext = createContext<AuthState | null>(null)
