import { describe, expect, it } from 'vitest'
import { describeStartError, describeTaskFailure } from '@/features/extraction/extraction-failures'
import { ApiError } from '@/services/api-error'
import { failureMessages } from '@/test/extraction-handlers'

const KNOWN_CODES = [
  'SITE_RESTRICTED',
  'ACCESS_RESTRICTED',
  'URL_BLOCKED',
  'PAGE_TIMEOUT',
  'NAVIGATION_FAILED',
  'UNSUPPORTED_CONTENT',
  'NOTHING_EXTRACTED',
  'TASK_TIMEOUT',
  'WORKER_ERROR',
  'QUEUE_UNAVAILABLE',
] as const

describe('describeTaskFailure', () => {
  it.each(KNOWN_CODES)('has its own title for %s and shows the server sentence', (code) => {
    const info = describeTaskFailure({ code, message: failureMessages[code] ?? '' })
    expect(info.title).not.toBe('Reading the page failed')
    expect(info.body).toBe(failureMessages[code])
  })

  it('offers "try again" only where trying again can help', () => {
    const retryable = KNOWN_CODES.filter((code) => describeTaskFailure({ code, message: 'x' }).actions.includes('retry'))
    expect(retryable).toEqual(['PAGE_TIMEOUT', 'NAVIGATION_FAILED', 'TASK_TIMEOUT', 'WORKER_ERROR', 'QUEUE_UNAVAILABLE'])
  })

  it('offers "use another link" where the link itself is the problem', () => {
    const another = KNOWN_CODES.filter((code) => describeTaskFailure({ code, message: 'x' }).actions.includes('another-link'))
    expect(another).toEqual(['URL_BLOCKED', 'UNSUPPORTED_CONTENT', 'NOTHING_EXTRACTED'])
  })

  it('never offers anything but manual entry for a restricted site', () => {
    expect(describeTaskFailure({ code: 'SITE_RESTRICTED', message: 'x' }).actions).toEqual([])
    expect(describeTaskFailure({ code: 'ACCESS_RESTRICTED', message: 'x' }).actions).toEqual([])
  })

  it('still gives a sensible answer for a code it does not know, and for no error at all', () => {
    expect(describeTaskFailure({ code: 'SOMETHING_NEW', message: 'It broke.' })).toMatchObject({ title: 'Reading the page failed', body: 'It broke.' })
    const none = describeTaskFailure(null)
    expect(none.title).toBe('Reading the page failed')
    expect(none.body).toContain('enter the job details by hand')
  })

  it('falls back to its own wording when the server sentence is empty', () => {
    expect(describeTaskFailure({ code: 'PAGE_TIMEOUT', message: '  ' }).body).toContain('too long')
  })
})

const apiError = (status: number, code: string, message = 'server text') => new ApiError({ status, code, message })

describe('describeStartError', () => {
  it('puts a malformed or unsafe address on the field', () => {
    expect(describeStartError(apiError(400, 'VALIDATION_ERROR')).kind).toBe('field')
    expect(describeStartError(apiError(400, 'URL_NOT_ALLOWED')).kind).toBe('field')
  })

  it('turns a restricted site into manual entry with the server sentence', () => {
    expect(describeStartError(apiError(422, 'SITE_RESTRICTED', 'Not for this site.'))).toEqual({ kind: 'restricted', message: 'Not for this site.' })
  })

  it('has its own text for the limit (429) and for an unavailable queue (503)', () => {
    const limit = describeStartError(apiError(429, 'EXTRACTION_LIMIT_REACHED'))
    expect(limit.kind).toBe('limit')
    expect(limit).toHaveProperty('title', expect.any(String))
    const down = describeStartError(apiError(503, 'EXTRACTION_UNAVAILABLE'))
    expect(down.kind).toBe('unavailable')
    expect(down).toHaveProperty('body', expect.stringContaining('Try again'))
  })

  it('describes anything else without showing internals', () => {
    expect(describeStartError(new Error('stack trace here'))).toMatchObject({ kind: 'other' })
    expect(JSON.stringify(describeStartError(new Error('stack trace here')))).not.toContain('stack trace')
  })
})
