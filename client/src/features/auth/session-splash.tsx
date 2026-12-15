/** Shown while the first answer of `GET /api/auth/me` is on its way, so no page flashes before a redirect. */
export function SessionSplash() {
  return (
    <div className="grid min-h-svh place-items-center p-6">
      <p role="status" className="text-muted-foreground">
        Checking your session…
      </p>
    </div>
  )
}
