import { describe, expect, it } from 'vitest'
import { laneRecords, withoutRecord, withRecord, withReplacedRecord, type LaneData } from '@/features/applications/application-cache'
import type { TrackedApplication } from '@/features/applications/application-schemas'

function record(id: string, status: TrackedApplication['status'] = 'APPLIED'): TrackedApplication {
  return {
    id,
    jobId: `job-${id}`,
    status,
    savedAt: '2026-12-01T00:00:00.000Z',
    appliedAt: null,
    statusUpdatedAt: '2026-12-01T00:00:00.000Z',
    notes: null,
    createdAt: '2026-12-01T00:00:00.000Z',
    updatedAt: '2026-12-01T00:00:00.000Z',
    availability: { state: 'AVAILABLE', reason: null },
    job: null,
  }
}

/** Two loaded pages of 2 and 1 records out of 5 in the lane. */
function lane(): LaneData {
  const pagination = { limit: 2, total: 5, totalPages: 3 }
  return {
    pageParams: [1, 2],
    pages: [
      { applications: [record('a'), record('b')], pagination: { ...pagination, page: 1 } },
      { applications: [record('c')], pagination: { ...pagination, page: 2 } },
    ],
  }
}

const ids = (data: LaneData) => laneRecords(data).map((item) => item.id)

describe('laneRecords', () => {
  it('lists the records of all loaded pages in order, each once', () => {
    const data = lane()
    data.pages[1]!.applications.unshift(record('b')) // moved between two page loads: seen on both pages
    expect(ids(data)).toEqual(['a', 'b', 'c'])
  })

  it('is empty for a lane that is not loaded', () => {
    expect(laneRecords(undefined)).toEqual([])
  })
})

describe('withoutRecord', () => {
  it('takes the record out, says where it was, and lowers every total', () => {
    const { data, position } = withoutRecord(lane(), 'b')
    expect(ids(data)).toEqual(['a', 'c'])
    expect(position).toEqual({ index: 1 })
    expect(data.pages.map((page) => page.pagination.total)).toEqual([4, 4])
  })

  it('changes nothing for a record the lane does not hold', () => {
    const before = lane()
    const { data, position } = withoutRecord(before, 'zzz')
    expect(data).toBe(before)
    expect(position).toBeNull()
  })
})

describe('withRecord', () => {
  it('puts a record at the top and raises every total', () => {
    const data = withRecord(lane(), record('new'))
    expect(ids(data)).toEqual(['new', 'a', 'b', 'c'])
    expect(data.pages.map((page) => page.pagination.total)).toEqual([6, 6])
  })

  it('puts a record back at the place it was taken from, across pages', () => {
    const { data: without, position } = withoutRecord(lane(), 'c')
    expect(ids(withRecord(without, record('c'), position?.index))).toEqual(['a', 'b', 'c'])
    const { data: withoutA, position: first } = withoutRecord(lane(), 'a')
    expect(ids(withRecord(withoutA, record('a'), first?.index))).toEqual(['a', 'b', 'c'])
  })

  it('never lists a record twice', () => {
    const before = lane()
    expect(withRecord(before, record('b'))).toBe(before)
  })
})

describe('withReplacedRecord', () => {
  it('swaps in the server copy and keeps the order', () => {
    const data = withReplacedRecord(lane(), { ...record('b'), notes: 'from the server' })
    expect(ids(data)).toEqual(['a', 'b', 'c'])
    expect(laneRecords(data)[1]?.notes).toBe('from the server')
  })
})
