import type { z } from 'zod'
import { ApiError } from '@/services/api-error'

const MALFORMED_MESSAGE = 'The server sent an unexpected response. Please try again.'

/**
 * Checks the `data` of a successful answer against its schema. A body of the wrong shape becomes an
 * `INVALID_RESPONSE` error (shown by ErrorState) instead of crashing a render. The error boundaries (docs/DECISIONS.md U3)
 * would catch such a crash, but they replace the whole page, while ErrorState keeps the page and offers a retry.
 */
export function parseResponse<T extends z.ZodType>(schema: T, body: unknown): z.infer<T> {
  const parsed = schema.safeParse(body)
  if (!parsed.success) throw new ApiError({ status: 200, code: 'INVALID_RESPONSE', message: MALFORMED_MESSAGE })
  return parsed.data
}
