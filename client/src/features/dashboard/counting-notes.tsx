import { ChevronRight } from 'lucide-react'
import { COUNTING_NOTES, NOTES_TITLE } from '@/features/dashboard/dashboard-copy'

/** The full rules behind the four numbers. A native `details`, so it works with the keyboard and without any script. */
export function CountingNotes() {
  return (
    <details className="group rounded-lg border border-border bg-card">
      <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 rounded-lg px-4 text-sm font-medium outline-none focus-visible:ring-2 focus-visible:ring-ring lg:min-h-9 [&::-webkit-details-marker]:hidden">
        <ChevronRight aria-hidden="true" className="size-4 text-muted-foreground group-open:rotate-90" />
        {NOTES_TITLE}
      </summary>
      <ul className="flex list-disc flex-col gap-2 border-t border-border py-4 pr-4 pl-9 text-sm text-muted-foreground">
        {COUNTING_NOTES.map((note) => (
          <li key={note} className="max-w-prose">
            {note}
          </li>
        ))}
      </ul>
    </details>
  )
}
