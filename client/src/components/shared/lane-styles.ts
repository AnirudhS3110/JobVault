import type { ApplicationStatus } from '@/types/application-status'

// Tailwind needs whole class names in the source, so each status spells out its own top rule. It is the same
// colour as the foot of the status tab, so the tab looks like it rests on the lane. The dashboard counts and the
// tracker board both draw their lanes with these.
export const LANE_RULES: Record<ApplicationStatus, string> = {
  SAVED: 'border-t-status-saved-foot',
  APPLIED: 'border-t-status-applied-foot',
  ASSESSMENT: 'border-t-status-assessment-foot',
  INTERVIEW: 'border-t-status-interview-foot',
  OFFER: 'border-t-status-offer-foot',
  REJECTED: 'border-t-status-rejected-foot',
  WITHDRAWN: 'border-t-status-withdrawn-foot',
}

// The ring on a card that has just landed in a lane (tracker only) uses the same colour as that lane's rule.
export const LANE_LANDED_RINGS: Record<ApplicationStatus, string> = {
  SAVED: 'outline-status-saved-foot',
  APPLIED: 'outline-status-applied-foot',
  ASSESSMENT: 'outline-status-assessment-foot',
  INTERVIEW: 'outline-status-interview-foot',
  OFFER: 'outline-status-offer-foot',
  REJECTED: 'outline-status-rejected-foot',
  WITHDRAWN: 'outline-status-withdrawn-foot',
}
