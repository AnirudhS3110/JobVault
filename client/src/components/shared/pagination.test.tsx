import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { Pagination } from '@/components/shared/pagination'

const pages = (page: number, totalPages: number) => ({ page, limit: 20, total: totalPages * 20, totalPages })

describe('Pagination', () => {
  it.each([0, 1])('renders nothing when there are %i pages', (totalPages) => {
    const { container } = render(<Pagination pagination={pages(1, totalPages)} onPageChange={() => undefined} />)
    expect(container).toBeEmptyDOMElement()
  })

  it('shows where the user is', () => {
    render(<Pagination pagination={pages(2, 7)} onPageChange={() => undefined} />)

    expect(screen.getByRole('navigation', { name: 'Pagination' })).toBeInTheDocument()
    expect(screen.getByText('Page 2 of 7')).toBeInTheDocument()
  })

  it('goes to the next and the previous page', async () => {
    const onPageChange = vi.fn()
    render(<Pagination pagination={pages(2, 7)} onPageChange={onPageChange} />)

    await userEvent.click(screen.getByRole('button', { name: 'Next' }))
    await userEvent.click(screen.getByRole('button', { name: 'Previous' }))
    expect(onPageChange.mock.calls).toEqual([[3], [1]])
  })

  it('does not go before the first page, and keeps the button focusable', async () => {
    const onPageChange = vi.fn()
    render(<Pagination pagination={pages(1, 3)} onPageChange={onPageChange} />)

    const previous = screen.getByRole('button', { name: 'Previous' })
    expect(previous).toHaveAttribute('aria-disabled', 'true')
    expect(previous).toBeEnabled()
    await userEvent.click(previous)
    expect(onPageChange).not.toHaveBeenCalled()
  })

  it('does not go past the last page', async () => {
    const onPageChange = vi.fn()
    render(<Pagination pagination={pages(3, 3)} onPageChange={onPageChange} />)

    const next = screen.getByRole('button', { name: 'Next' })
    expect(next).toHaveAttribute('aria-disabled', 'true')
    await userEvent.click(next)
    expect(onPageChange).not.toHaveBeenCalled()
  })
})
