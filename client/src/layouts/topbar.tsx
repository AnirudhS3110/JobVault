import { Menu } from 'lucide-react'
import { SheetTrigger } from '@/components/ui/sheet'
import { Button } from '@/components/ui/button'
import { Wordmark } from '@/layouts/wordmark'

/** The bar above pages on screens narrower than the fixed sidebar. Must sit inside the shell's <Sheet>. */
export function Topbar() {
  return (
    <header className="sticky top-0 z-30 flex h-14 items-center gap-2 border-b bg-background/95 px-3">
      <SheetTrigger asChild>
        <Button variant="ghost" size="icon-lg" aria-label="Open navigation" className="size-11">
          <Menu aria-hidden="true" />
        </Button>
      </SheetTrigger>
      <Wordmark />
    </header>
  )
}
