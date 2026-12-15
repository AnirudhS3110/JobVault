import { House, type LucideIcon } from 'lucide-react'

export interface NavItem {
  label: string
  to: string
  icon: LucideIcon
  /** Match the path exactly, so `/` is not "current" on every page. */
  end?: boolean
}

/**
 * The sidebar. Only routes that exist are listed: each stage adds its own line when it adds its page, so
 * there are no dead links and no placeholder pages.
 */
export const NAV_ITEMS: readonly NavItem[] = [{ label: 'Home', to: '/', icon: House, end: true }]
