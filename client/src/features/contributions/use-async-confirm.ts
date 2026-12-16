import { useCallback, useRef, useState } from 'react'

/**
 * Lets code `await` a question put to the person ("Make it private?"). `ask(detail)` opens the question and resolves
 * with the answer: true for the confirm button, false for anything else (Cancel, Escape). The dialog is driven by
 * `open` and `detail`; wire `answer` to its buttons.
 */
export function useAsyncConfirm<T>() {
  const [state, setState] = useState<{ open: boolean; detail: T | null }>({ open: false, detail: null })
  const resolver = useRef<((answer: boolean) => void) | null>(null)

  const ask = useCallback(
    (detail: T) =>
      new Promise<boolean>((resolve) => {
        resolver.current?.(false)
        resolver.current = resolve
        setState({ open: true, detail })
      }),
    [],
  )

  const answer = useCallback((value: boolean) => {
    resolver.current?.(value)
    resolver.current = null
    setState((current) => ({ ...current, open: false }))
  }, [])

  return { open: state.open, detail: state.detail, ask, answer }
}
