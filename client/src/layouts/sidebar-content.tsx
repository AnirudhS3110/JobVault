import { NavLink } from 'react-router-dom'
import { NAV_ITEMS } from '@/layouts/nav-items'
import { UserMenu } from '@/layouts/user-menu'
import { Wordmark } from '@/layouts/wordmark'
import { cn } from '@/lib/utils'

/** Wordmark, navigation and user menu. Rendered in the fixed sidebar on wide screens and in the drawer on narrow ones. */
export function SidebarContent({ onNavigate }: { onNavigate?: () => void }) {
  return (
    <div className="flex h-full flex-col gap-4 bg-sidebar p-3 text-sidebar-foreground">
      <div className="px-2 pt-2">
        <Wordmark />
      </div>
      <nav aria-label="Main" className="flex-1">
        <ul className="flex flex-col gap-1">
          {NAV_ITEMS.map(({ label, to, icon: Icon, end }) => (
            <li key={to}>
              <NavLink
                to={to}
                end={end}
                onClick={onNavigate}
                className={({ isActive }) =>
                  cn(
                    'flex min-h-11 items-center gap-3 rounded-lg px-3 text-sm outline-none hover:bg-sidebar-accent focus-visible:ring-2 focus-visible:ring-sidebar-ring lg:min-h-9',
                    isActive && 'bg-sidebar-accent font-medium text-sidebar-accent-foreground',
                  )
                }
              >
                <Icon aria-hidden="true" className="size-4" />
                {label}
              </NavLink>
            </li>
          ))}
        </ul>
      </nav>
      <div className="border-t border-sidebar-border pt-3">
        <UserMenu />
      </div>
    </div>
  )
}
