import type { LucideIcon } from 'lucide-react'
import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'

interface EmptyStateProps {
  icon?: LucideIcon
  title: string
  description?: ReactNode
  /** What the user can do about it, usually one button or link. */
  action?: ReactNode
  /**
   * Level of the title, so it fits under the page's own headings. `1` is for a state that takes the place of the
   * whole page (no `PageHeader` above it), so the page still has its one level-one heading.
   */
  headingLevel?: 1 | 2 | 3
  className?: string
}

/** An empty list or screen: say what is missing and offer the next step. */
export function EmptyState({ icon: Icon, title, description, action, headingLevel = 2, className }: EmptyStateProps) {
  const Heading = headingLevel === 1 ? 'h1' : headingLevel === 2 ? 'h2' : 'h3'

  return (
    <div
      className={cn(
        'flex flex-col items-start gap-3 rounded-lg border border-dashed border-border bg-card/50 px-6 py-10 sm:items-center sm:text-center',
        className,
      )}
    >
      {Icon && <Icon aria-hidden="true" className="size-8 text-muted-foreground" />}
      <Heading className="text-lg font-semibold">{title}</Heading>
      {description && <p className="max-w-prose text-muted-foreground">{description}</p>}
      {action && <div className="pt-1">{action}</div>}
    </div>
  )
}
