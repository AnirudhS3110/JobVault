import { useCallback } from 'react'
import { useSearchParams } from 'react-router-dom'
import type { ExploreParams } from '@/features/jobs/jobs-api'
import { SEARCH_MAX_LENGTH } from '@/features/jobs/jobs-copy'

/** What is sent as `q`: trimmed and cut to the server's limit; empty means no search. */
export function normalizeQuery(text: string): string {
  return text.trim().slice(0, SEARCH_MAX_LENGTH).trim()
}

/** The page number in `?page=`; anything that is not a whole number of 1 or more is page 1. */
export function parsePage(raw: string | null): number {
  const page = Number(raw)
  return raw !== null && Number.isSafeInteger(page) && page >= 1 ? page : 1
}

function buildSearch(q: string, page: number): URLSearchParams {
  const next = new URLSearchParams()
  if (q) next.set('q', q)
  if (page > 1) next.set('page', String(page))
  return next
}

/**
 * The Explore search text and page live in the URL (`?q=&page=`), so a reload, the back button and a shared
 * link all keep them. A search replaces the history entry and returns to page 1; a page change adds one.
 * Values that make no sense (`?page=abc`, `?page=0`) fall back to the defaults instead of reaching the server.
 */
export function useExploreParams() {
  const [searchParams, setSearchParams] = useSearchParams()
  const params: ExploreParams = { q: normalizeQuery(searchParams.get('q') ?? ''), page: parsePage(searchParams.get('page')) }
  const { q, page } = params

  const setQuery = useCallback(
    (next: string) => setSearchParams(buildSearch(normalizeQuery(next), 1), { replace: true }),
    [setSearchParams],
  )
  const setPage = useCallback((next: number) => setSearchParams(buildSearch(q, next)), [setSearchParams, q])

  return { params: { q, page }, setQuery, setPage }
}
