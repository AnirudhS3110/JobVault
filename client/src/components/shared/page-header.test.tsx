import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { PageHeader } from '@/components/shared/page-header'

describe('PageHeader', () => {
  it('renders the title as the level 1 heading', () => {
    render(<PageHeader title="Explore jobs" />)
    expect(screen.getByRole('heading', { level: 1, name: 'Explore jobs' })).toBeInTheDocument()
  })

  it('renders the description and actions when given', () => {
    render(<PageHeader title="Explore jobs" description="Shared by the community" actions={<button>Add job</button>} />)
    expect(screen.getByText('Shared by the community')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Add job' })).toBeInTheDocument()
  })

  it('renders text with HTML-like characters literally', () => {
    render(<PageHeader title="<b>Bold?</b>" />)
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('<b>Bold?</b>')
  })
})
