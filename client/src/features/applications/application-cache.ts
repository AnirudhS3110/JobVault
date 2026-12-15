import type { InfiniteData, QueryClient } from '@tanstack/react-query'
import { applicationKeys } from '@/features/applications/applications-api'
import type { ApplicationList, TrackedApplication } from '@/features/applications/application-schemas'
import { APPLICATION_STATUSES, type ApplicationStatus } from '@/types/application-status'

/** What one lane holds in the query cache: the pages loaded so far. */
export type LaneData = InfiniteData<ApplicationList, number>

/** Where a card sat in its lane, counted over all loaded pages, so it can be put back exactly there. */
export interface LanePosition {
  index: number
}

/** The records of a lane in order, each once. A record that moved between two page loads can appear twice. */
export function laneRecords(data: LaneData | undefined): TrackedApplication[] {
  if (!data) return []
  const seen = new Set<string>()
  return data.pages.flatMap((page) => page.applications).filter((record) => !seen.has(record.id) && !!seen.add(record.id))
}

/** `data` without the record `id` (and one less in every page's total), plus where it was. */
export function withoutRecord(data: LaneData, id: string): { data: LaneData; position: LanePosition | null } {
  const index = laneRecords(data).findIndex((record) => record.id === id)
  if (index === -1) return { data, position: null }
  const pages = data.pages.map((page) => ({
    ...page,
    applications: page.applications.filter((record) => record.id !== id),
    pagination: { ...page.pagination, total: Math.max(0, page.pagination.total - 1) },
  }))
  return { data: { ...data, pages }, position: { index } }
}

/** `data` with `record` inserted at `index` over all loaded pages (the top when omitted), and one more in every total. */
export function withRecord(data: LaneData, record: TrackedApplication, index = 0): LaneData {
  if (laneRecords(data).some((existing) => existing.id === record.id)) return data
  let before = 0
  let inserted = false
  const pages = data.pages.map((page, pageIndex) => {
    const isLast = pageIndex === data.pages.length - 1
    const pageEnd = before + page.applications.length
    const here = !inserted && (index <= pageEnd || isLast)
    const applications = here
      ? [...page.applications.slice(0, index - before), record, ...page.applications.slice(index - before)]
      : page.applications
    before = pageEnd
    if (here) inserted = true
    return { ...page, applications, pagination: { ...page.pagination, total: page.pagination.total + 1 } }
  })
  return { ...data, pages }
}

/** `data` with `record` replacing the stored copy that has the same id. */
export function withReplacedRecord(data: LaneData, record: TrackedApplication): LaneData {
  return {
    ...data,
    pages: data.pages.map((page) => ({
      ...page,
      applications: page.applications.map((existing) => (existing.id === record.id ? record : existing)),
    })),
  }
}

function setLane(queryClient: QueryClient, status: ApplicationStatus, update: (data: LaneData) => LaneData) {
  queryClient.setQueryData<LaneData>(applicationKeys.lane(status), (data) => (data ? update(data) : data))
}

/** Takes a card out of its lane and returns where it was (null when that lane was not loaded or did not hold it). */
export function takeFromLane(queryClient: QueryClient, status: ApplicationStatus, id: string): LanePosition | null {
  const data = queryClient.getQueryData<LaneData>(applicationKeys.lane(status))
  if (!data) return null
  const result = withoutRecord(data, id)
  if (result.position) queryClient.setQueryData<LaneData>(applicationKeys.lane(status), result.data)
  return result.position
}

/** Puts a card into a lane, at the top unless an index is given. A lane that is not loaded is left alone. */
export function putInLane(queryClient: QueryClient, status: ApplicationStatus, record: TrackedApplication, index?: number) {
  setLane(queryClient, status, (data) => withRecord(data, record, index))
}

/** Replaces the copy of `record` in its lane (after the server's answer) and in the opened detail. */
export function storeRecord(queryClient: QueryClient, record: TrackedApplication) {
  setLane(queryClient, record.status, (data) => withReplacedRecord(data, record))
  // Only an opened detail is refreshed; creating one here would make a later open skip its own request.
  if (queryClient.getQueryData(applicationKeys.detail(record.id))) {
    queryClient.setQueryData<TrackedApplication>(applicationKeys.detail(record.id), record)
  }
}

/** Removes a record from whichever lane holds it, and from the detail cache. */
export function dropRecord(queryClient: QueryClient, id: string) {
  for (const status of APPLICATION_STATUSES) takeFromLane(queryClient, status, id)
  queryClient.removeQueries({ queryKey: applicationKeys.detail(id) })
}

/** The cached copy of a record, from the opened detail or from any lane (used while the detail loads). */
export function findCachedRecord(queryClient: QueryClient, id: string): TrackedApplication | undefined {
  const detail = queryClient.getQueryData<TrackedApplication>(applicationKeys.detail(id))
  if (detail) return detail
  for (const status of APPLICATION_STATUSES) {
    const found = laneRecords(queryClient.getQueryData<LaneData>(applicationKeys.lane(status))).find((record) => record.id === id)
    if (found) return found
  }
  return undefined
}
