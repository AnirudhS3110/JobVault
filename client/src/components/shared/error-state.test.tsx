import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { ErrorState } from '@/components/shared/error-state'
import { ApiError } from '@/services/api-error'

const apiError = (code: string, message: string, status = 500) => new ApiError({ status, code, message })

describe('ErrorState', () => {
  it('is an alert with the title', () => {
    render(<ErrorState error={apiError('NOT_FOUND', 'Job not found', 404)} title="Couldn’t load the job" />)

    expect(screen.getByRole('alert')).toBeInTheDocument()
    expect(screen.getByRole('heading', { level: 2, name: 'Couldn’t load the job' })).toBeInTheDocument()
  })

  it('shows the server message for a server-coded error', () => {
    render(<ErrorState error={apiError('NOT_FOUND', 'Job not found', 404)} />)
    expect(screen.getByText('Job not found')).toBeInTheDocument()
  })

  it.each([
    ['NETWORK_ERROR', /could not be reached/i],
    ['TIMEOUT', /too long to answer/i],
    ['INVALID_RESPONSE', /could not read/i],
  ])('uses its own text, not the technical message, for %s', (code, expected) => {
    render(<ErrorState error={apiError(code, 'ECONNREFUSED 127.0.0.1:5000', 0)} />)

    expect(screen.getByText(expected)).toBeInTheDocument()
    expect(screen.queryByText(/ECONNREFUSED/)).not.toBeInTheDocument()
  })

  it('does not leak the message of an error that is not an ApiError', () => {
    render(<ErrorState error={new TypeError("Cannot read properties of undefined (reading 'x')")} />)

    expect(screen.getByText(/something went wrong/i, { selector: 'p' })).toBeInTheDocument()
    expect(screen.queryByText(/Cannot read properties/)).not.toBeInTheDocument()
  })

  it('has no retry button unless the caller can retry', () => {
    render(<ErrorState error={apiError('INTERNAL_SERVER_ERROR', 'Something went wrong')} />)
    expect(screen.queryByRole('button')).not.toBeInTheDocument()
  })

  it('calls onRetry when the button is pressed', async () => {
    const onRetry = vi.fn()
    render(<ErrorState error={apiError('INTERNAL_SERVER_ERROR', 'Something went wrong')} onRetry={onRetry} />)

    await userEvent.click(screen.getByRole('button', { name: 'Try again' }))
    expect(onRetry).toHaveBeenCalledTimes(1)
  })

  it('disables the button and says so while retrying', () => {
    render(<ErrorState error={apiError('INTERNAL_SERVER_ERROR', 'x')} onRetry={() => undefined} isRetrying />)
    expect(screen.getByRole('button', { name: 'Trying again…' })).toBeDisabled()
  })

  it('renders a server message with HTML-like characters literally', () => {
    render(<ErrorState error={apiError('VALIDATION_ERROR', '<img src=x onerror=alert(1)>', 400)} />)
    expect(screen.getByText('<img src=x onerror=alert(1)>')).toBeInTheDocument()
    expect(document.querySelector('img')).toBeNull()
  })
})
