export const APP_NAME = 'JobVault'

/** What a route says about itself through `handle` (read centrally, so no page sets its own title). */
export interface RouteHandle {
  title: string
}

function hasTitle(handle: unknown): handle is RouteHandle {
  return typeof handle === 'object' && handle !== null && 'title' in handle && typeof handle.title === 'string' && handle.title !== ''
}

/**
 * The document title for the matched routes, outermost first: the deepest route that has a `handle.title` wins,
 * so a nested route can override its parent. Routes without one (layouts) are skipped.
 */
export function titleFromMatches(matches: readonly { handle: unknown }[]): string {
  for (const match of matches.toReversed()) {
    if (hasTitle(match.handle)) return `${match.handle.title} – ${APP_NAME}`
  }
  return APP_NAME
}
