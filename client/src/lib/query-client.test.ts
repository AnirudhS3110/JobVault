import { MutationObserver, QueryObserver } from '@tanstack/react-query'
import { describe, expect, it } from 'vitest'
import { createQueryClient } from '@/lib/query-client'
import { ApiError } from '@/services/api-error'

function apiError(status: number): ApiError {
  return new ApiError({ status, code: status === 0 ? 'NETWORK_ERROR' : 'X', message: 'x' })
}

/** Runs a query that always fails with `error` and returns how many times it was attempted. */
async function attemptsUntilGivingUp(error: Error): Promise<number> {
  const client = createQueryClient()
  let attempts = 0
  const observer = new QueryObserver(client, {
    queryKey: ['test'],
    queryFn: () => {
      attempts += 1
      return Promise.reject(error)
    },
    retryDelay: 0, // keep the test fast; the retry decision is what is under test
  })
  await observer.refetch({ throwOnError: false })
  return attempts
}

describe('createQueryClient', () => {
  it('returns a new client every time', () => {
    expect(createQueryClient()).not.toBe(createQueryClient())
  })

  it('treats data as fresh for 30 seconds and does not refetch on window focus', () => {
    const queries = createQueryClient().getDefaultOptions().queries
    expect(queries?.staleTime).toBe(30_000)
    expect(queries?.refetchOnWindowFocus).toBe(false)
  })

  it.each([400, 401, 403, 404, 409, 422, 429])('does not retry a %i answer', async (status) => {
    expect(await attemptsUntilGivingUp(apiError(status))).toBe(1)
  })

  it.each([500, 503, 0])('retries a status %i failure twice (3 attempts in all)', async (status) => {
    expect(await attemptsUntilGivingUp(apiError(status))).toBe(3)
  })

  it('retries an unknown (non-ApiError) failure twice', async () => {
    expect(await attemptsUntilGivingUp(new Error('boom'))).toBe(3)
  })

  it('never retries a mutation', async () => {
    const client = createQueryClient()
    let attempts = 0
    const observer = new MutationObserver(client, {
      mutationFn: () => {
        attempts += 1
        return Promise.reject(apiError(503))
      },
    })
    await observer.mutate().catch(() => undefined)
    expect(attempts).toBe(1)
  })
})
