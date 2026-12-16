import { useMutation, useMutationState, useQueryClient, type QueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import {
  dropRecord,
  putInLane,
  storeRecord,
  takeFromLane,
  type LanePosition,
} from '@/features/applications/application-cache'
import type { TrackedApplication } from '@/features/applications/application-schemas'
import { applicationKeys, patchApplication } from '@/features/applications/applications-api'
import { MOVE_FAILED, MOVE_GONE, MOVE_GONE_DESCRIPTION, toastMoved } from '@/features/applications/applications-copy'
import { invalidateTracker, TRACKER_MUTATION } from '@/features/applications/invalidate-tracker'
import { withApplication } from '@/features/jobs/job-cache'
import { jobKeys } from '@/features/jobs/jobs-api'
import { describeError } from '@/lib/describe-error'
import { isApiError } from '@/services/api-error'
import type { ApplicationStatus } from '@/types/application-status'

export const MOVE_MUTATION_KEY = [TRACKER_MUTATION, 'move'] as const

export interface MoveRequest {
  application: TrackedApplication
  status: ApplicationStatus
  /** No toast of its own: a change to several rows at once (use-bulk-tracker-actions.ts) says one thing for all. */
  quiet?: boolean
}

interface MoveContext {
  position: LanePosition | null
  previousDetail: TrackedApplication | undefined
}

function showStatusOnJob(queryClient: QueryClient, application: TrackedApplication, status: ApplicationStatus) {
  queryClient.setQueriesData({ queryKey: jobKeys.all }, (data: unknown) =>
    withApplication(data, application.jobId, { id: application.id, status }),
  )
}

/**
 * Changes a record's status: the card leaves its lane and lands at the top of the new one at once (the server sorts
 * by last status change, so the top is where it will be), the badge on every cached copy of the job follows, and
 * the call goes out. If the server refuses, only this card goes back to where it was (docs/DECISIONS.md R4).
 * Everything runs in the mutation options, not in `mutate()` callbacks, so it completes even if the card that
 * started it has been unmounted.
 */
export function useMoveApplication() {
  const queryClient = useQueryClient()

  return useMutation<TrackedApplication, unknown, MoveRequest, MoveContext>({
    mutationKey: MOVE_MUTATION_KEY,
    mutationFn: ({ application, status }) => patchApplication(application.id, { status }),
    onMutate: async ({ application, status }) => {
      // A reload that finishes after the change would put the old lanes back.
      await queryClient.cancelQueries({ queryKey: applicationKeys.all })
      await queryClient.cancelQueries({ queryKey: jobKeys.all })
      const previousDetail = queryClient.getQueryData<TrackedApplication>(applicationKeys.detail(application.id))
      const position = takeFromLane(queryClient, application.status, application.id)
      const moved: TrackedApplication = { ...application, status, statusUpdatedAt: new Date().toISOString() }
      putInLane(queryClient, status, moved)
      if (previousDetail) queryClient.setQueryData<TrackedApplication>(applicationKeys.detail(application.id), { ...previousDetail, status })
      showStatusOnJob(queryClient, application, status)
      return { position, previousDetail }
    },
    onSuccess: (record, { status, quiet }) => {
      // The server's copy has the real dates (the first move to Applied also stamps the applied date).
      storeRecord(queryClient, record)
      showStatusOnJob(queryClient, record, record.status)
      if (!quiet) toast.success(toastMoved(status))
    },
    onError: (error, { application, status, quiet }, context) => {
      if (isApiError(error) && error.code === 'NOT_FOUND') {
        // Gone in another tab: there is nothing to put back.
        dropRecord(queryClient, application.id)
        queryClient.setQueriesData({ queryKey: jobKeys.all }, (data: unknown) => withApplication(data, application.jobId, null))
        if (!quiet) toast.error(MOVE_GONE, { description: MOVE_GONE_DESCRIPTION })
        return
      }
      // Undo for this card alone, not a snapshot of the whole cache: another move in flight stays.
      takeFromLane(queryClient, status, application.id)
      if (context?.position) putInLane(queryClient, application.status, application, context.position.index)
      if (context?.previousDetail) queryClient.setQueryData(applicationKeys.detail(application.id), context.previousDetail)
      showStatusOnJob(queryClient, application, application.status)
      if (!quiet) toast.error(MOVE_FAILED, { description: describeError(error) })
    },
    onSettled: () => invalidateTracker(queryClient),
  })
}

/** Ids of the records with a move in flight: their cards cannot be moved again until the server answers. */
export function useMovingIds(): ReadonlySet<string> {
  const requests = useMutationState({
    filters: { mutationKey: MOVE_MUTATION_KEY, status: 'pending' },
    select: (mutation) => (mutation.state.variables as MoveRequest | undefined)?.application.id,
  })
  return new Set(requests.filter((id): id is string => typeof id === 'string'))
}
