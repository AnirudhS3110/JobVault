import { describe, expect, it } from 'vitest'
import { isHttpsUrl, parseWebUrl } from '@/lib/web-url'

describe('parseWebUrl', () => {
  it.each(['https://example.com/a?b=1', 'http://example.com'])('accepts %s', (value) => {
    expect(parseWebUrl(value)).not.toBeNull()
  })

  it.each(['javascript:alert(1)', 'data:text/html,<b>x</b>', 'ftp://example.com', 'example.com', '', '//example.com'])(
    'rejects %j',
    (value) => {
      expect(parseWebUrl(value)).toBeNull()
    },
  )
})

describe('isHttpsUrl', () => {
  it('is true only for https', () => {
    expect(isHttpsUrl('https://lh3.googleusercontent.com/a')).toBe(true)
    expect(isHttpsUrl('http://example.com/a.png')).toBe(false)
    expect(isHttpsUrl('javascript:alert(1)')).toBe(false)
  })
})
