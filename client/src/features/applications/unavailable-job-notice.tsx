import { Ban, EyeOff, TriangleAlert, type LucideIcon } from 'lucide-react'
import type { NoticeKind, UnavailableNotice } from '@/features/applications/application-labels'
import { cn } from '@/lib/utils'

const NOTICE_ICONS: Record<NoticeKind, LucideIcon> = { hidden: EyeOff, removed: Ban, fake: TriangleAlert }

/**
 * Stands in for a job the person can no longer see. Never shows anything about the job. In a card it is only the
 * title line; in the sheet it also says what the person's own record still holds.
 */
export function UnavailableJobNotice({
  notice,
  variant,
  className,
}: {
  notice: UnavailableNotice
  variant: 'card' | 'sheet'
  className?: string
}) {
  const Icon = NOTICE_ICONS[notice.kind]
  const warning = notice.kind === 'fake'

  if (variant === 'card') {
    return (
      <span className={cn('flex items-start gap-1.5 text-sm font-medium', warning ? 'text-destructive' : 'text-muted-foreground', className)}>
        <Icon aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
        <span className="min-w-0 text-balance">{notice.title}</span>
      </span>
    )
  }
  return (
    <div
      className={cn(
        'flex flex-col gap-1.5 rounded-lg border px-4 py-3',
        warning ? 'border-destructive/40 bg-destructive/10' : 'border-dashed border-border bg-muted/40',
        className,
      )}
    >
      <p className={cn('flex items-start gap-2 font-medium', warning && 'text-destructive')}>
        <Icon aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
        <span>{notice.title}</span>
      </p>
      <p className="text-sm text-muted-foreground">{notice.description}</p>
    </div>
  )
}
