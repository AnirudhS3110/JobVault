import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { StatusBadge } from '@/components/shared/status-badge'
import { APPLICATION_STATUSES, APPLICATION_STATUS_LABELS } from '@/types/application-status'

describe('StatusBadge', () => {
  it.each(APPLICATION_STATUSES)('shows the text label for %s, so colour is never the only signal', (status) => {
    render(<StatusBadge status={status} />)

    const badge = screen.getByText(APPLICATION_STATUS_LABELS[status])
    expect(badge).toHaveAttribute('data-status', status)
    expect(badge.querySelector('svg')).toHaveAttribute('aria-hidden', 'true')
  })

  it('has seven distinct labels', () => {
    expect(new Set(Object.values(APPLICATION_STATUS_LABELS)).size).toBe(7)
    expect(APPLICATION_STATUSES).toHaveLength(7)
  })

  it('gives every status its own colour classes', () => {
    const classes = APPLICATION_STATUSES.map((status) => {
      const { container, unmount } = render(<StatusBadge status={status} />)
      const value = container.firstElementChild?.className ?? ''
      unmount()
      return value
    })
    expect(new Set(classes).size).toBe(7)
  })
})
