import type { ComponentType } from 'react'
import { LoadFailedPage } from '@/components/shared/load-failed-page'

/**
 * The `lazy` of a page route: fetches the page's code the first time the route is visited (Stage 9b, one chunk
 * per page) and hands React Router the named component.
 *
 * A failed fetch (a stale deploy, no network) does not reject. It resolves to a "this page couldn't load" screen
 * that sits where the page would, so the sidebar stays and the cause never reaches the screen (it goes to the
 * console). The reason it is not a route `errorElement`: React Router's boundary would sit between the shell's
 * `ErrorBoundary` and the page and take over every render crash too. React Router keeps the result of a `lazy`,
 * so the screen stays until the page is reloaded, which is what its button does.
 */
export function loadPage<K extends string>(
  importPage: () => Promise<Record<K, ComponentType>>,
  name: K,
): () => Promise<{ Component: ComponentType }> {
  return async () => {
    try {
      const module = await importPage()
      return { Component: module[name] }
    } catch (error) {
      console.error('A page could not be loaded', error)
      return { Component: LoadFailedPage }
    }
  }
}
