import { useSearchParams } from 'react-router-dom'
import { PageHeader } from '@/components/shared/page-header'
import { Button } from '@/components/ui/button'
import { googleSignInUrl } from '@/features/auth/auth-api'

// The backend sends every failed sign-in to /login?error=auth_failed (docs/API.md). It does not say
// why (denied consent, bad state, unverified or already-used email), so neither does this text.
const AUTH_FAILED_CODE = 'auth_failed'

export function LoginPage() {
  const [searchParams] = useSearchParams()
  const signInFailed = searchParams.get('error') === AUTH_FAILED_CODE

  return (
    <>
      <PageHeader
        title="Sign in to JobVault"
        description="Save job opportunities, share them with the community and track your applications."
      />
      {signInFailed && (
        <p role="alert" className="mb-6 rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive">
          We couldn’t sign you in with Google. Please try again. If it keeps happening, check that your Google email is
          verified.
        </p>
      )}
      <Button asChild size="lg">
        {/* A plain link: sign-in is a full-page navigation to the API, which redirects to Google. */}
        <a href={googleSignInUrl()}>Continue with Google</a>
      </Button>
    </>
  )
}
