import {
  FAKE_NOTICE_DESCRIPTION,
  FAKE_NOTICE_TITLE,
  HIDDEN_NOTICE_DESCRIPTION,
  HIDDEN_NOTICE_TITLE,
  REMOVED_NOTICE_DESCRIPTION,
  REMOVED_NOTICE_TITLE,
} from '@/features/applications/applications-copy'
import type { TrackedApplication } from '@/features/applications/application-schemas'

export type NoticeKind = 'hidden' | 'removed' | 'fake'

export interface UnavailableNotice {
  kind: NoticeKind
  title: string
  description: string
}

/**
 * What to say in place of a job the person can no longer see, or `null` when the job is available. Nothing about the
 * job is known in these states, not even its title (docs/API.md "Applications"); a removed job with an unknown
 * reason is shown as a plain removal.
 */
export function unavailableNotice(application: Pick<TrackedApplication, 'availability'>): UnavailableNotice | null {
  const { state, reason } = application.availability
  if (state === 'AVAILABLE') return null
  if (state === 'HIDDEN_BY_POSTER') return { kind: 'hidden', title: HIDDEN_NOTICE_TITLE, description: HIDDEN_NOTICE_DESCRIPTION }
  if (reason === 'FAKE_OR_MISLEADING') return { kind: 'fake', title: FAKE_NOTICE_TITLE, description: FAKE_NOTICE_DESCRIPTION }
  return { kind: 'removed', title: REMOVED_NOTICE_TITLE, description: REMOVED_NOTICE_DESCRIPTION }
}

/** A name for the record in labels and announcements: the job title, or the notice that stands in for it. */
export function applicationName(application: TrackedApplication): string {
  if (application.job) return application.job.title
  return unavailableNotice(application)?.title ?? application.id
}

/** `YYYY-MM-DD` of an ISO date, read in UTC like every date in the app; empty for none or text that is not a date. */
export function toDateInput(iso: string | null | undefined): string {
  if (!iso) return ''
  const date = new Date(iso)
  return Number.isNaN(date.getTime()) ? '' : date.toISOString().slice(0, 10)
}
