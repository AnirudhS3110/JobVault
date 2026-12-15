import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { ExternalLink } from '@/components/shared/external-link'

describe('ExternalLink', () => {
  it('opens in a new tab without leaking the opener or the referrer', () => {
    render(<ExternalLink href="https://example.com/jobs/1">Original posting</ExternalLink>)
    const link = screen.getByRole('link')

    expect(link).toHaveAttribute('href', 'https://example.com/jobs/1')
    expect(link).toHaveAttribute('target', '_blank')
    expect(link).toHaveAttribute('rel', 'noopener noreferrer')
  })

  it('names the destination site and says that it opens a new tab', () => {
    render(<ExternalLink href="https://careers.example.com/jobs/1">Original posting</ExternalLink>)

    expect(screen.getByRole('link', { name: 'Original posting careers.example.com (opens in a new tab)' })).toBeInTheDocument()
  })

  it('shows only the site when there is no label', () => {
    render(<ExternalLink href="https://example.com/jobs/1" />)

    expect(screen.getByRole('link', { name: 'example.com (opens in a new tab)' })).toBeInTheDocument()
  })

  it.each(['javascript:alert(1)', 'data:text/html,<b>x</b>', 'not a url'])('never makes a link of %j', (href) => {
    render(<ExternalLink href={href}>Open</ExternalLink>)

    expect(screen.queryByRole('link')).not.toBeInTheDocument()
    expect(screen.getByText(href)).toBeInTheDocument()
  })
})
