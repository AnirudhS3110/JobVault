import { describe, expect, it } from 'vitest'
import { pollDelay } from '@/features/extraction/poll-delay'

describe('pollDelay', () => {
  it('checks every 2 seconds at first', () => {
    for (let answers = 0; answers < 10; answers += 1) expect(pollDelay(answers)).toBe(2000)
  })

  it('then slows down gently, one step longer each time', () => {
    const delays = [10, 11, 12, 13].map(pollDelay)
    expect(delays).toEqual([2500, 3125, 3906, 4883])
  })

  it('never waits more than 5 seconds', () => {
    expect(pollDelay(14)).toBe(5000)
    expect(pollDelay(500)).toBe(5000)
  })
})
