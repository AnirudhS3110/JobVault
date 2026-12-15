import { Outlet } from 'react-router-dom'

/** The empty application shell: a skip link and the main landmark. Navigation arrives in Stage 3. */
export function RootLayout() {
  return (
    <>
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded-md focus:bg-background focus:px-3 focus:py-2 focus:text-sm focus:ring-2 focus:ring-ring"
      >
        Skip to main content
      </a>
      <main id="main-content" tabIndex={-1} className="mx-auto min-h-svh w-full max-w-5xl px-4 py-8 outline-none">
        <Outlet />
      </main>
    </>
  )
}
