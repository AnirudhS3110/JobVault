const BASE_DELAY_MS = 2000
const MAX_DELAY_MS = 5000
/** The first polls are all at the base pace; after that the pause grows gently. */
const STEADY_POLLS = 10
const GROWTH = 1.25

/**
 * The pause before the next check of a task, given how many answers have arrived: 2 s for the first ten, then
 * 2.5 s, 3.1 s, 3.9 s, 4.9 s and never more than 5 s (docs/FRONTEND_ROADMAP.md Stage 8: "every 2 s with a gentle
 * backoff"). A task is abandoned by the server after about five minutes, so the pace never needs to go slower.
 */
export function pollDelay(answers: number): number {
  if (answers < STEADY_POLLS) return BASE_DELAY_MS
  return Math.min(MAX_DELAY_MS, Math.round(BASE_DELAY_MS * GROWTH ** (answers - STEADY_POLLS + 1)))
}
