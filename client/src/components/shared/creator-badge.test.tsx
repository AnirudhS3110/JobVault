import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { CreatorBadge } from '@/components/shared/creator-badge'

describe('CreatorBadge', () => {
  it('shows the name and initials when there is no picture', () => {
    render(<CreatorBadge creator={{ name: 'Jane Doe', profilePicture: null }} />)

    expect(screen.getByText('Jane Doe')).toBeInTheDocument()
    expect(screen.getByText('JD')).toBeInTheDocument()
  })

  it('shows "Unknown contributor" when the account no longer exists', () => {
    render(<CreatorBadge creator={null} />)

    expect(screen.getByText('Unknown contributor')).toBeInTheDocument()
  })

  it('shows a name made of markup as text', () => {
    render(<CreatorBadge creator={{ name: '<img src=x onerror=alert(1)>', profilePicture: null }} />)

    expect(screen.getByText('<img src=x onerror=alert(1)>')).toBeInTheDocument()
    expect(document.querySelector('img')).toBeNull()
  })
})
