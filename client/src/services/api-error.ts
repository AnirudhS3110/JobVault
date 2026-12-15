interface ApiErrorInit {
  status: number
  code: string
  message: string
  details?: unknown
}

/**
 * The one error type every failed API call ends as (docs/API.md section 1). Branch on `code`,
 * never on `message`. `status` 0 means no HTTP response was received (see api-client.ts).
 */
export class ApiError extends Error {
  readonly status: number
  readonly code: string
  readonly details: unknown

  constructor(init: ApiErrorInit) {
    super(init.message)
    this.name = 'ApiError'
    this.status = init.status
    this.code = init.code
    this.details = init.details
  }

  /** A 4xx answer: the request itself was rejected, so repeating it unchanged will not help. */
  get isClientError(): boolean {
    return this.status >= 400 && this.status < 500
  }
}

export function isApiError(value: unknown): value is ApiError {
  return value instanceof ApiError
}
