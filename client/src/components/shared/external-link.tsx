import { ExternalLink as ExternalLinkIcon } from 'lucide-react'
import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'
import { parseWebUrl } from '@/lib/web-url'

interface ExternalLinkProps {
  /** An address from a user or a web page. Only http and https become links; anything else is shown as text. */
  href: string
  /** What the link is ("Original posting"). The site's name is always added after it, so the destination is visible. */
  children?: ReactNode
  className?: string
}

/**
 * A link to another website. Opens in a new tab with `rel="noopener noreferrer"`, names its destination and says
 * so to screen readers. An address that is not http or https (`javascript:`, `data:`, plain text) is never a link.
 */
export function ExternalLink({ href, children, className }: ExternalLinkProps) {
  const url = parseWebUrl(href)
  if (!url) return <span className={cn('break-all', className)}>{href}</span>

  return (
    <a
      href={url.href}
      target="_blank"
      rel="noopener noreferrer"
      className={cn(
        'inline-flex max-w-full items-center gap-1.5 text-primary underline underline-offset-4 hover:text-primary/80 focus-visible:rounded-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring',
        className,
      )}
    >
      <span className="min-w-0 break-words">
        {children}
        {children && ' '}
        <span className={cn(children && 'text-muted-foreground')}>{url.hostname}</span>
      </span>
      <ExternalLinkIcon aria-hidden="true" className="size-3.5 shrink-0" />
      {/* A text node of its own: names are built from text nodes, and a space inside the hidden span can be dropped. */}
      {' '}
      <span className="sr-only">(opens in a new tab)</span>
    </a>
  )
}
