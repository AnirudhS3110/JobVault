import { http, HttpResponse } from 'msw'
import { describe, expect, it } from 'vitest'
import { fetchCurrentUser, googleSignInUrl, logoutRequest } from '@/features/auth/auth-api'
import { ApiError } from '@/services/api-error'
import { meServerError, meSignedIn, meSignedOut, testUser } from '@/test/auth-handlers'
import { server } from '@/test/msw-server'

describe('fetchCurrentUser', () => {
  it('returns the user from the { user } envelope', async () => {
    server.use(meSignedIn())

    await expect(fetchCurrentUser()).resolves.toEqual(testUser)
  })

  it('ignores fields it does not know', async () => {
    server.use(meSignedIn({ ...testUser, googleId: 'never exposed' } as typeof testUser))

    await expect(fetchCurrentUser()).resolves.toEqual(testUser)
  })

  it.each([
    ['no user', {}],
    ['a user without an email', { user: { id: '1', name: 'Jane', profilePicture: null, createdAt: '2026-12-15T10:00:00.000Z' } }],
    ['a name that is not text', { user: { ...testUser, name: 42 } }],
    ['a picture that is not text or null', { user: { ...testUser, profilePicture: 5 } }],
  ])('rejects an answer with %s as INVALID_RESPONSE, not as signed out', async (_label, data) => {
    server.use(http.get('*/api/auth/me', () => HttpResponse.json({ success: true, data })))

    await expect(fetchCurrentUser()).rejects.toMatchObject({ code: 'INVALID_RESPONSE' })
  })

  it('returns null for 401 UNAUTHORIZED: signed out is a value, not an error', async () => {
    server.use(meSignedOut())

    await expect(fetchCurrentUser()).resolves.toBeNull()
  })

  it('throws an ApiError for a 500, because that does not say the user is signed out', async () => {
    server.use(meServerError())

    await expect(fetchCurrentUser()).rejects.toMatchObject({ status: 500, code: 'INTERNAL_SERVER_ERROR' })
  })

  it('throws for a network failure', async () => {
    server.use(http.get('*/api/auth/me', () => HttpResponse.error()))

    const failure: unknown = await fetchCurrentUser().catch((error: unknown) => error)

    expect(failure).toBeInstanceOf(ApiError)
    expect(failure).toMatchObject({ status: 0, code: 'NETWORK_ERROR' })
  })

  it('throws for a 401 that is not our UNAUTHORIZED envelope (for example an HTML page)', async () => {
    server.use(http.get('*/api/auth/me', () => new HttpResponse('<html>Unauthorized</html>', { status: 401 })))

    await expect(fetchCurrentUser()).rejects.toMatchObject({ status: 401, code: 'INVALID_RESPONSE' })
  })
})

describe('logoutRequest', () => {
  it('posts to /auth/logout and returns the data', async () => {
    let method = ''
    server.use(
      http.post('*/api/auth/logout', ({ request }) => {
        method = request.method
        return HttpResponse.json({ success: true, data: { loggedOut: true } })
      }),
    )

    await expect(logoutRequest()).resolves.toEqual({ loggedOut: true })
    expect(method).toBe('POST')
  })
})

describe('googleSignInUrl', () => {
  it('is the API base URL plus /auth/google (the default base is /api)', () => {
    expect(googleSignInUrl()).toBe('/api/auth/google')
  })
})
