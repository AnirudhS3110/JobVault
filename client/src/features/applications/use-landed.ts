import { useEffect, useState } from 'react'

/** How long the ring stays on a card that has just landed in a new lane. The fade inside it is in `index.css`. */
export const LANDED_MS = 2000

/**
 * The one card that has just been filed in a new lane (docs/DECISIONS.md V5). `markLanded` is called when the
 * server has saved a move, so a move that is refused never gets the ring; the mark clears itself.
 */
export function useLanded() {
  const [landedId, setLandedId] = useState<string | null>(null)

  useEffect(() => {
    if (landedId === null) return undefined
    const timer = setTimeout(() => setLandedId(null), LANDED_MS)
    return () => clearTimeout(timer)
  }, [landedId])

  return { landedId, markLanded: setLandedId }
}
