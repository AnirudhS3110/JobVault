import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { LoadingSkeleton } from '@/components/shared/loading-skeleton'

describe('LoadingSkeleton', () => {
  it('announces one status with the label and hides the shapes', () => {
    const { container } = render(<LoadingSkeleton label="Loading jobs" count={4} />)

    expect(screen.getByRole('status')).toHaveTextContent('Loading jobs…')
    expect(screen.getByRole('status')).toHaveAttribute('aria-busy', 'true')
    const shapes = container.querySelector('[aria-hidden="true"]')
    expect(shapes?.children).toHaveLength(4)
  })

  it('draws the card variant as a grid', () => {
    const { container } = render(<LoadingSkeleton variant="cards" count={3} />)
    expect(container.querySelector('.grid')?.children).toHaveLength(3)
  })
})
