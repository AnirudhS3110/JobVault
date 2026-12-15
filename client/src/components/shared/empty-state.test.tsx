import { Inbox } from 'lucide-react'
import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { EmptyState } from '@/components/shared/empty-state'

describe('EmptyState', () => {
  it('shows the title as a level 2 heading by default, with the description and action', () => {
    render(<EmptyState icon={Inbox} title="No jobs yet" description="Add the first one." action={<a href="/x">Add a job</a>} />)

    expect(screen.getByRole('heading', { level: 2, name: 'No jobs yet' })).toBeInTheDocument()
    expect(screen.getByText('Add the first one.')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Add a job' })).toBeInTheDocument()
  })

  it('can sit one level lower', () => {
    render(<EmptyState title="Nothing here" headingLevel={3} />)
    expect(screen.getByRole('heading', { level: 3, name: 'Nothing here' })).toBeInTheDocument()
  })

  it('hides the decorative icon from assistive technology', () => {
    const { container } = render(<EmptyState icon={Inbox} title="Empty" />)
    expect(container.querySelector('svg')).toHaveAttribute('aria-hidden', 'true')
  })
})
