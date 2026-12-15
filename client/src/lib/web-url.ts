/** The parsed URL when `value` is an http or https address, otherwise `null`. Anything else (javascript:, data:, text) is never linked. */
export function parseWebUrl(value: string): URL | null {
  try {
    const url = new URL(value)
    return url.protocol === 'http:' || url.protocol === 'https:' ? url : null
  } catch {
    return null
  }
}

/** True for an https address, the only kind loaded as a picture. */
export function isHttpsUrl(value: string): boolean {
  return parseWebUrl(value)?.protocol === 'https:'
}
