import type { LucideIcon } from 'lucide-react'
import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'

interface InlineNoticeProps {
  icon: LucideIcon
  title: string
  /** Plain text only: it can come from a web page or the server. */
  children?: ReactNode
  /** Buttons for what to do next. */
  actions?: ReactNode
  /** `alert` for something that went wrong, `status` for information. */
  role?: 'alert' | 'status'
  /** `warning` is for real errors; everything expected (a restricted site, an AI helper) stays neutral. */
  tone?: 'neutral' | 'warning'
  className?: string
}

/** A short boxed message above a form or next to a step: an icon, a title, a sentence and optional buttons. */
export function InlineNotice({ icon: Icon, title, children, actions, role = 'status', tone = 'neutral', className }: InlineNoticeProps) {
  return (
    <div
      role={role}
      className={cn(
        'flex max-w-2xl flex-col gap-3 rounded-lg border px-4 py-3',
        tone === 'warning' ? 'border-destructive/40 bg-destructive/10' : 'border-dashed border-border bg-muted/40',
        className,
      )}
    >
      <div className="flex items-start gap-2.5">
        <Icon aria-hidden="true" className={cn('mt-0.5 size-4 shrink-0', tone === 'warning' ? 'text-destructive' : 'text-muted-foreground')} />
        <div className="flex min-w-0 flex-col gap-1">
          <p className="font-medium">{title}</p>
          {children && <p className="text-sm text-muted-foreground [overflow-wrap:anywhere]">{children}</p>}
        </div>
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2 pl-6.5">{actions}</div>}
    </div>
  )
}
