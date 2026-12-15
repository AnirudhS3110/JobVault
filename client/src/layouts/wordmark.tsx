import { Vault } from 'lucide-react'
import { cn } from '@/lib/utils'

/** The product name in the serif face, the only place besides page titles that uses it. */
export function Wordmark({ className }: { className?: string }) {
  return (
    <span className={cn('inline-flex items-center gap-2 font-heading text-xl font-semibold tracking-tight', className)}>
      <Vault aria-hidden="true" className="size-5 text-primary" />
      JobVault
    </span>
  )
}
