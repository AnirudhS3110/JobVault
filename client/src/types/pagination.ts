/** The `pagination` object of every list response (docs/API.md section 1). Pages start at 1. */
export interface Pagination {
  page: number
  limit: number
  total: number
  totalPages: number
}
