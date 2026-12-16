import { env } from '@/lib/env'
import { currentUserBodySchema } from '@/features/auth/auth-schemas'
import type { AuthUser } from '@/features/auth/auth-types'
import { apiGet, apiPost } from '@/services/api-client'
import { isApiError } from '@/services/api-error'
import { parseResponse } from '@/services/parse-response'

/** Query keys of the session. Everything under `['auth']` survives `endSession`. */
export const authKeys = {
  all: ['auth'] as const,
  me: ['auth', 'me'] as const,
}

/**
 * The signed-in user, or `null` when there is no valid session. A 401 is the normal "signed out"
 * answer, so it is a value here, not an error: that keeps `GET /api/auth/me` out of the global
 * 401 handler (docs/DECISIONS.md N1). Any other failure (network, 5xx, a malformed answer) is
 * thrown, because it does not tell us the user is signed out. The user is checked against its schema
 * (docs/DECISIONS.md section U), so a wrong shape is an `INVALID_RESPONSE` error and never reaches a render.
 */
export async function fetchCurrentUser(): Promise<AuthUser | null> {
  try {
    const { user } = parseResponse(currentUserBodySchema, await apiGet<unknown>('/auth/me'))
    return user
  } catch (error) {
    if (isApiError(error) && error.status === 401 && error.code === 'UNAUTHORIZED') return null
    throw error
  }
}

export function logoutRequest(): Promise<{ loggedOut: boolean }> {
  return apiPost<{ loggedOut: boolean }>('/auth/logout')
}

/** Where the browser navigates to start Google sign-in: a full page navigation, never an XHR. */
export function googleSignInUrl(): string {
  return `${env.apiBaseUrl}/auth/google`
}
