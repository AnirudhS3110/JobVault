import { useTrackerLane } from '@/features/applications/use-tracker-lane'
import type { ApplicationStatus } from '@/types/application-status'

export type TrackerLanes = Record<ApplicationStatus, ReturnType<typeof useTrackerLane>>

/** All seven lanes, loaded side by side. One call per status (no loop), so the order of hooks never changes. */
export function useTrackerLanes(): TrackerLanes {
  return {
    SAVED: useTrackerLane('SAVED'),
    APPLIED: useTrackerLane('APPLIED'),
    ASSESSMENT: useTrackerLane('ASSESSMENT'),
    INTERVIEW: useTrackerLane('INTERVIEW'),
    OFFER: useTrackerLane('OFFER'),
    REJECTED: useTrackerLane('REJECTED'),
    WITHDRAWN: useTrackerLane('WITHDRAWN'),
  }
}
