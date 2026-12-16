import { Outlet } from 'react-router-dom'
import { SkipLink } from '@/layouts/skip-link'
import { Wordmark } from '@/layouts/wordmark'

/** The frame for pages a visitor can see (the login page): the wordmark and one centred column. */
export function PublicLayout() {
  return (
    <>
      <SkipLink />
      <div className="mx-auto flex min-h-svh w-full max-w-md flex-col gap-10 px-4 py-10 sm:py-16">
        {/* A banner landmark: the product name must not sit outside every landmark (found by the axe check). */}
        <header>
          <Wordmark className="text-2xl" />
        </header>
        <main id="main-content" tabIndex={-1} className="outline-none">
          <Outlet />
        </main>
      </div>
    </>
  )
}
