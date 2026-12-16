import { useEffect, useRef } from 'react'
import { Link } from 'react-router-dom'
import {
  APP_CRASH_RETRY,
  APP_CRASH_TEXT,
  APP_CRASH_TITLE,
  LOAD_FAILED_TEXT,
  LOAD_FAILED_TITLE,
  PAGE_CRASH_HOME,
  PAGE_CRASH_RETRY,
  PAGE_CRASH_TEXT,
  PAGE_CRASH_TITLE,
} from '@/components/shared/crash-copy'
import { Button } from '@/components/ui/button'

interface CrashScreenProps {
  /**
   * `page` sits inside the shell's `main`; `app` replaces everything and is the last resort; `load` also sits
   * inside `main` but is for a page whose code could not be fetched, where only a reload helps.
   */
  variant: 'page' | 'app' | 'load'
  onRetry: () => void
}

/** What a failed render shows. The heading takes focus, because the path did not change and nothing else would announce it. */
export function CrashScreen({ variant, onRetry }: CrashScreenProps) {
  const heading = useRef<HTMLHeadingElement>(null)

  useEffect(() => {
    heading.current?.focus()
  }, [])

  if (variant === 'app') {
    return (
      <main id="main-content" className="grid min-h-svh place-items-center p-6">
        <div className="max-w-md">
          <h1 ref={heading} tabIndex={-1} className="font-heading text-3xl font-semibold tracking-tight">
            {APP_CRASH_TITLE}
          </h1>
          <p className="mt-2 text-muted-foreground">{APP_CRASH_TEXT}</p>
          <Button className="mt-6" onClick={onRetry}>
            {APP_CRASH_RETRY}
          </Button>
        </div>
      </main>
    )
  }

  if (variant === 'load') {
    return (
      <div className="max-w-prose pt-2">
        <h1 ref={heading} tabIndex={-1} className="font-heading text-3xl font-semibold tracking-tight text-balance">
          {LOAD_FAILED_TITLE}
        </h1>
        <p className="mt-2 text-muted-foreground">{LOAD_FAILED_TEXT}</p>
        <Button className="mt-6" onClick={onRetry}>
          {APP_CRASH_RETRY}
        </Button>
      </div>
    )
  }

  return (
    <div className="max-w-prose pt-2">
      <h1 ref={heading} tabIndex={-1} className="font-heading text-3xl font-semibold tracking-tight text-balance">
        {PAGE_CRASH_TITLE}
      </h1>
      <p className="mt-2 text-muted-foreground">{PAGE_CRASH_TEXT}</p>
      <div className="mt-6 flex flex-wrap gap-2">
        <Button onClick={onRetry}>{PAGE_CRASH_RETRY}</Button>
        <Button asChild variant="outline">
          <Link to="/">{PAGE_CRASH_HOME}</Link>
        </Button>
      </div>
    </div>
  )
}
