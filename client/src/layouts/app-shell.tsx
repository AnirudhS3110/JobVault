import { useState } from 'react'
import { Outlet } from 'react-router-dom'
import { Sheet, SheetContent, SheetDescription, SheetTitle } from '@/components/ui/sheet'
import { useMediaQuery } from '@/hooks/use-media-query'
import { SidebarContent } from '@/layouts/sidebar-content'
import { SkipLink } from '@/layouts/skip-link'
import { Topbar } from '@/layouts/topbar'

/** Width at which the fixed sidebar replaces the top bar and drawer (Tailwind's `lg`). */
const SIDEBAR_QUERY = '(min-width: 1024px)'

/**
 * The frame of every signed-in page. Wide screens get a fixed sidebar; narrower ones get a top bar and the
 * same sidebar as a drawer. Only one of them is mounted, so there is one `nav` landmark at any width.
 */
export function AppShell() {
  const isWide = useMediaQuery(SIDEBAR_QUERY)
  const [drawerOpen, setDrawerOpen] = useState(false)

  // A drawer left open while the window grows must not come back when it shrinks again. State is adjusted
  // during render (React's pattern for reacting to a changed value) rather than in an effect.
  const [wasWide, setWasWide] = useState(isWide)
  if (wasWide !== isWide) {
    setWasWide(isWide)
    if (isWide) setDrawerOpen(false)
  }

  const page = (
    <main id="main-content" tabIndex={-1} className="min-w-0 flex-1 outline-none">
      <div className="mx-auto w-full max-w-6xl px-4 py-6 sm:px-6 lg:px-10 lg:py-10">
        <Outlet />
      </div>
    </main>
  )

  if (isWide) {
    return (
      <div className="flex min-h-svh">
        <SkipLink />
        <aside className="sticky top-0 h-svh w-60 shrink-0 border-r border-sidebar-border">
          <SidebarContent />
        </aside>
        {page}
      </div>
    )
  }

  return (
    <Sheet open={drawerOpen} onOpenChange={setDrawerOpen}>
      <SkipLink />
      <Topbar />
      <SheetContent side="left" className="w-72 max-w-[85vw] p-0">
        <SheetTitle className="sr-only font-sans">Navigation</SheetTitle>
        <SheetDescription className="sr-only">Pages and your account</SheetDescription>
        <SidebarContent onNavigate={() => setDrawerOpen(false)} />
      </SheetContent>
      {page}
    </Sheet>
  )
}
