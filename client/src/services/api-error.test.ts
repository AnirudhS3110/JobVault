import { describe, expect, it } from 'vitest'
import { ApiError, isApiError } from '@/services/api-error'

describe('ApiError', () => {
  it('carries status, code, message and details', () => {
    const details = [{ path: 'title', message: 'Required' }]
    const error = new ApiError({ status: 400, code: 'VALIDATION_ERROR', message: 'Request validation failed', details })

    expect(error).toBeInstanceOf(Error)
    expect(error.name).toBe('ApiError')
    expect(error.status).toBe(400)
    expect(error.code).toBe('VALIDATION_ERROR')
    expect(error.message).toBe('Request validation failed')
    expect(error.details).toEqual(details)
  })

  it('has no details by default', () => {
    expect(new ApiError({ status: 404, code: 'NOT_FOUND', message: 'Not found' }).details).toBeUndefined()
  })

  it('is recognised by isApiError, and plain errors are not', () => {
    expect(isApiError(new ApiError({ status: 500, code: 'INTERNAL_SERVER_ERROR', message: 'x' }))).toBe(true)
    expect(isApiError(new Error('x'))).toBe(false)
    expect(isApiError({ status: 500, code: 'X', message: 'x' })).toBe(false)
  })

  it.each([
    [400, true],
    [401, true],
    [404, true],
    [499, true],
    [0, false],
    [500, false],
    [503, false],
  ])('status %i: isClientError is %s', (status, expected) => {
    expect(new ApiError({ status, code: 'X', message: 'x' }).isClientError).toBe(expected)
  })
})
