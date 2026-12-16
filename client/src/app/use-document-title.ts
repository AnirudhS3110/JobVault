import { useEffect } from 'react'
import { useMatches } from 'react-router-dom'
import { titleFromMatches } from '@/app/route-handle'

/** Keeps `document.title` in step with the matched routes' `handle.title`. Mounted once, in the root layout. */
export function useDocumentTitle(): void {
  const title = titleFromMatches(useMatches())

  useEffect(() => {
    document.title = title
  }, [title])
}
