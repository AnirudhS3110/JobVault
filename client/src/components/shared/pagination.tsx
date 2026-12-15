import { ChevronLeft, ChevronRight } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import type { Pagination as PaginationData } from '@/types/pagination'

interface PaginationProps {
  pagination: PaginationData
  onPageChange: (page: number) => void
  className?: string
}

/**
 * Previous / "Page 2 of 7" / Next for the API's page-based lists. Hidden when there is one page or none.
 * At either end the button is aria-disabled, not disabled, so keyboard focus is not lost when the last page loads.
 */
export function Pagination({ pagination, onPageChange, className }: PaginationProps) {
  const { page, totalPages } = pagination
  if (totalPages <= 1) return null

  const atStart = page <= 1
  const atEnd = page >= totalPages

  return (
    <nav aria-label="Pagination" className={cn('flex items-center justify-between gap-3 pt-6', className)}>
      <Button variant="outline" className="aria-disabled:opacity-50" aria-disabled={atStart} onClick={() => !atStart && onPageChange(page - 1)}>
        <ChevronLeft aria-hidden="true" data-icon="inline-start" />
        Previous
      </Button>
      <p aria-live="polite" className="text-sm text-muted-foreground">
        Page {page} of {totalPages}
      </p>
      <Button variant="outline" className="aria-disabled:opacity-50" aria-disabled={atEnd} onClick={() => !atEnd && onPageChange(page + 1)}>
        Next
        <ChevronRight aria-hidden="true" data-icon="inline-end" />
      </Button>
    </nav>
  )
}
