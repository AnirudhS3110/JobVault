import { Briefcase, CalendarClock, MapPin } from 'lucide-react'
import type { ReactNode } from 'react'
import type { Job } from '@/features/jobs/job-schemas'
import { closingLabel } from '@/features/jobs/job-dates'

function MetaItem({ icon: Icon, children }: { icon: typeof MapPin; children: ReactNode }) {
  return (
    <li className="inline-flex min-w-0 items-center gap-1.5">
      <Icon aria-hidden="true" className="size-3.5 shrink-0" />
      <span className="min-w-0 break-words">{children}</span>
    </li>
  )
}

/** Place, kind of work and closing date, each with an icon. Fields the job does not have are left out. */
export function JobMeta({ job }: { job: Pick<Job, 'location' | 'employmentType' | 'closingDate'> }) {
  const closing = closingLabel(job.closingDate)
  if (!job.location && !job.employmentType && !closing) return null

  return (
    <ul className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted-foreground">
      {job.location && <MetaItem icon={MapPin}>{job.location}</MetaItem>}
      {job.employmentType && <MetaItem icon={Briefcase}>{job.employmentType}</MetaItem>}
      {closing && <MetaItem icon={CalendarClock}>{closing}</MetaItem>}
    </ul>
  )
}
