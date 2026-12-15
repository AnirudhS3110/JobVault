import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { VisibilityBadge } from '@/components/shared/visibility-badge'

describe('VisibilityBadge', () => {
  it('says Public for PUBLIC', () => {
    render(<VisibilityBadge visibility="PUBLIC" />)
    expect(screen.getByText('Public')).toHaveAttribute('data-visibility', 'PUBLIC')
  })

  it('says Private for PRIVATE', () => {
    render(<VisibilityBadge visibility="PRIVATE" />)
    expect(screen.getByText('Private')).toHaveAttribute('data-visibility', 'PRIVATE')
  })
})
