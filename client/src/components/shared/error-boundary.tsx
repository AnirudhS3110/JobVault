import { Component, type ErrorInfo, type ReactNode } from 'react'

interface ErrorBoundaryProps {
  children: ReactNode
  /**
   * What to show instead of the children. It is not given the error: the text of an error is for the console,
   * never for the screen, so it cannot leak into the page by accident. `reset` tries the children again.
   */
  fallback: (reset: () => void) => ReactNode
  /** When this value changes the children are tried again (the path, so leaving a broken page clears the failure). */
  resetKey?: string
}

interface ErrorBoundaryState {
  failed: boolean
  /** The `resetKey` the state was last matched against. */
  resetKey: string | undefined
}

/**
 * Catches errors thrown while the children render, so one broken page does not blank the whole app. It does not
 * catch errors in event handlers or promises (queries and mutations report those through `ErrorState` and toasts).
 */
export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  override state: ErrorBoundaryState = { failed: false, resetKey: this.props.resetKey }

  static getDerivedStateFromError(): Pick<ErrorBoundaryState, 'failed'> {
    return { failed: true }
  }

  // Clearing the failure while rendering (not in componentDidUpdate) means the new page is in the same commit that
  // moves focus to it; an after-the-fact reset would leave focus on a fallback that is then removed.
  static getDerivedStateFromProps(props: ErrorBoundaryProps, state: ErrorBoundaryState): ErrorBoundaryState | null {
    return props.resetKey === state.resetKey ? null : { failed: false, resetKey: props.resetKey }
  }

  override componentDidCatch(error: Error, info: ErrorInfo): void {
    // The only trace of the failure: there is no remote error reporting in V1.
    console.error('A page failed to render:', error, info.componentStack)
  }

  reset = (): void => {
    this.setState({ failed: false })
  }

  override render(): ReactNode {
    return this.state.failed ? this.props.fallback(this.reset) : this.props.children
  }
}
