import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi, type MockInstance } from 'vitest'
import { ErrorBoundary } from '@/components/shared/error-boundary'

const SECRET = '<img src=x onerror=alert(1)> db password hunter2'
let shouldThrow = false

function Child() {
  if (shouldThrow) throw new Error(SECRET)
  return <p>The page</p>
}

function Fallback({ reset }: { reset: () => void }) {
  return (
    <div>
      <p>Fallback shown</p>
      <button type="button" onClick={reset}>
        Retry
      </button>
    </div>
  )
}

function renderBoundary(resetKey?: string) {
  const tree = (key?: string) => (
    <ErrorBoundary resetKey={key} fallback={(reset) => <Fallback reset={reset} />}>
      <Child />
    </ErrorBoundary>
  )
  const view = render(tree(resetKey))
  return { ...view, rerenderWith: (key?: string) => view.rerender(tree(key)) }
}

let consoleError: MockInstance

beforeEach(() => {
  shouldThrow = false
  // React and the boundary both log a render error; keep the test output readable and assert on it instead.
  consoleError = vi.spyOn(console, 'error').mockImplementation(() => undefined)
})

afterEach(() => {
  consoleError.mockRestore()
})

describe('ErrorBoundary', () => {
  it('renders its children when nothing fails', () => {
    renderBoundary()
    expect(screen.getByText('The page')).toBeInTheDocument()
    expect(screen.queryByText('Fallback shown')).not.toBeInTheDocument()
  })

  it('shows the fallback when a child throws while rendering', () => {
    shouldThrow = true
    renderBoundary()

    expect(screen.getByText('Fallback shown')).toBeInTheDocument()
    expect(screen.queryByText('The page')).not.toBeInTheDocument()
  })

  it('never puts the error text on the screen, and logs it to the console', () => {
    shouldThrow = true
    const { container } = renderBoundary()

    expect(container).not.toHaveTextContent('hunter2')
    expect(container.querySelector('img')).toBeNull()
    expect(consoleError).toHaveBeenCalledWith('A page failed to render:', expect.objectContaining({ message: SECRET }), expect.any(String))
  })

  it('tries the children again when the fallback asks to reset', async () => {
    shouldThrow = true
    renderBoundary()

    shouldThrow = false
    await userEvent.click(screen.getByRole('button', { name: 'Retry' }))

    expect(screen.getByText('The page')).toBeInTheDocument()
  })

  it('shows the fallback again when the retry fails too', async () => {
    shouldThrow = true
    renderBoundary()

    await userEvent.click(screen.getByRole('button', { name: 'Retry' }))

    expect(screen.getByText('Fallback shown')).toBeInTheDocument()
  })

  it('clears the failure when the reset key changes', () => {
    shouldThrow = true
    const { rerenderWith } = renderBoundary('/broken')

    shouldThrow = false
    rerenderWith('/fine')

    expect(screen.getByText('The page')).toBeInTheDocument()
    expect(screen.queryByText('Fallback shown')).not.toBeInTheDocument()
  })

  it('keeps the fallback while the reset key stays the same', () => {
    shouldThrow = true
    const { rerenderWith } = renderBoundary('/broken')

    shouldThrow = false
    rerenderWith('/broken')

    expect(screen.getByText('Fallback shown')).toBeInTheDocument()
  })
})
