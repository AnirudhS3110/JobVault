import { Button } from '@/components/ui/button'
import { describeError } from '@/lib/describe-error'

interface AuthErrorScreenProps {
  error: Error
  onRetry: () => void
}

/** The session could not be checked (network or server problem). The user is not told they are signed out. */
export function AuthErrorScreen({ error, onRetry }: AuthErrorScreenProps) {
  return (
    <main className="grid min-h-svh place-items-center p-6">
      <div role="alert" className="max-w-md">
        <h1 className="font-heading text-3xl font-semibold tracking-tight">We couldn’t check your session</h1>
        <p className="mt-2 text-muted-foreground">{describeError(error)}</p>
        <Button className="mt-6" onClick={onRetry}>
          Try again
        </Button>
      </div>
    </main>
  )
}
