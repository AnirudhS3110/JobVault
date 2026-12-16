import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useCallback, useState } from 'react'
import { toast } from 'sonner'
import { dropRecord } from '@/features/applications/application-cache'
import type { TrackedApplication } from '@/features/applications/application-schemas'
import {
  MOVE_FAILED,
  MOVE_SOME_FAILED_DESCRIPTION,
  REMOVE_MANY_FAILED,
  REMOVE_SOME_FAILED_DESCRIPTION,
  toastMovedMany,
  toastMovedSome,
  toastRemovedMany,
  toastRemovedSome,
} from '@/features/applications/applications-copy'
import { invalidateTracker, TRACKER_MUTATION } from '@/features/applications/invalidate-tracker'
import { useMoveApplication } from '@/features/applications/use-move-application'
import { removeRecord } from '@/features/applications/use-remove-application'
import { withApplication } from '@/features/jobs/job-cache'
import { jobKeys } from '@/features/jobs/jobs-api'
import { describeError } from '@/lib/describe-error'
import type { ApplicationStatus } from '@/types/application-status'

/** The first reason a change was refused, for the one toast that speaks for all rows. */
function firstReason(results: readonly PromiseSettledResult<unknown>[]): string | undefined {
  const refused = results.find((result): result is PromiseRejectedResult => result.status === 'rejected')
  return refused ? describeError(refused.reason) : undefined
}

/**
 * Changes the status of several rows at once. Each row goes through the single-row move (so it changes on screen at
 * once and goes back by itself if the server refuses it), but quietly, and one toast tells how it went. Rows that
 * already have the status are left out. There is no bulk endpoint: this is one request per row.
 *
 * It is not a mutation of its own on purpose: a tracker mutation that stayed open until every row move had finished
 * would make `invalidateTracker` think another change is still running, so the last row move would never reload.
 */
export function useMoveApplications() {
  const { mutateAsync } = useMoveApplication()
  const [isPending, setIsPending] = useState(false)

  const moveMany = useCallback(
    async (applications: readonly TrackedApplication[], status: ApplicationStatus) => {
      const targets = applications.filter((application) => application.status !== status)
      if (targets.length === 0) return
      setIsPending(true)
      try {
        const results = await Promise.allSettled(targets.map((application) => mutateAsync({ application, status, quiet: true })))
        const done = results.filter((result) => result.status === 'fulfilled').length
        const failed = targets.length - done
        if (failed === 0) toast.success(toastMovedMany(done, status))
        else if (done === 0) toast.error(MOVE_FAILED, { description: firstReason(results) })
        else toast.error(toastMovedSome(done, targets.length, status), { description: MOVE_SOME_FAILED_DESCRIPTION(failed) })
      } finally {
        setIsPending(false)
      }
    },
    [mutateAsync],
  )

  return { moveMany, isPending }
}

interface RemoveManyResult {
  removed: TrackedApplication[]
  failed: number
  reason: string | undefined
}

/**
 * Removes several records for good, like the single removal: not optimistic (the person has just confirmed), and a
 * row that is already gone counts as removed. One toast says how it went; rows the server refused stay where they are.
 */
export function useRemoveApplications() {
  const queryClient = useQueryClient()

  return useMutation<RemoveManyResult, unknown, readonly TrackedApplication[]>({
    mutationKey: [TRACKER_MUTATION, 'remove-many'],
    mutationFn: async (applications) => {
      const results = await Promise.allSettled(applications.map(removeRecord))
      return {
        removed: applications.filter((_, index) => results[index]?.status === 'fulfilled'),
        failed: results.filter((result) => result.status === 'rejected').length,
        reason: firstReason(results),
      }
    },
    onSuccess: ({ removed, failed, reason }, applications) => {
      for (const application of removed) {
        dropRecord(queryClient, application.id)
        queryClient.setQueriesData({ queryKey: jobKeys.all }, (data: unknown) => withApplication(data, application.jobId, null))
      }
      if (failed === 0) toast.success(toastRemovedMany(removed.length))
      else if (removed.length === 0) toast.error(REMOVE_MANY_FAILED, { description: reason })
      else toast.error(toastRemovedSome(removed.length, applications.length), { description: REMOVE_SOME_FAILED_DESCRIPTION(failed) })
    },
    onSettled: () => invalidateTracker(queryClient),
  })
}
