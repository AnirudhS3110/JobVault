import { z } from 'zod'

/** The `pagination` object of every list response (docs/API.md section 1). Pages start at 1. */
export interface Pagination {
  page: number
  limit: number
  total: number
  totalPages: number
}

export const paginationSchema = z.object({
  page: z.number().int().positive(),
  limit: z.number().int().positive(),
  total: z.number().int().nonnegative(),
  totalPages: z.number().int().nonnegative(),
}) satisfies z.ZodType<Pagination>
