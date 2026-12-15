import { http, HttpResponse } from 'msw'
import type { AuthUser } from '@/features/auth/auth-types'

// Bodies are copied from docs/API.md ("Authentication" and section 1).
export const testUser: AuthUser = {
  id: '665f1c2e9b1e8a0012345678',
  email: 'jane@example.com',
  name: 'Jane Doe',
  profilePicture: null,
  createdAt: '2026-12-15T10:00:00.000Z',
}

export function meSignedIn(user: AuthUser = testUser) {
  return http.get('*/api/auth/me', () => HttpResponse.json({ success: true, data: { user } }))
}

export function meSignedOut() {
  return http.get('*/api/auth/me', () =>
    HttpResponse.json(
      { success: false, error: { code: 'UNAUTHORIZED', message: 'Authentication required' } },
      { status: 401 },
    ),
  )
}

export function meServerError() {
  return http.get('*/api/auth/me', () =>
    HttpResponse.json(
      { success: false, error: { code: 'INTERNAL_SERVER_ERROR', message: 'Something went wrong' } },
      { status: 500 },
    ),
  )
}

/** The 401 answer any session-protected endpoint gives when the session is gone or expired. */
export function unauthorizedEnvelope() {
  return HttpResponse.json(
    { success: false, error: { code: 'UNAUTHORIZED', message: 'Authentication required' } },
    { status: 401 },
  )
}
