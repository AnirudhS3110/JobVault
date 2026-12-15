import { http, HttpResponse } from 'msw'
import { describe, expect, it } from 'vitest'
import { dashboardKeys, fetchDashboard } from '@/features/dashboard/dashboard-api'
import { dashboardMalformed, dashboardNormal, dashboardOk, dashboardZero } from '@/test/dashboard-handlers'
import { server } from '@/test/msw-server'
import { isApiError } from '@/services/api-error'

describe('fetchDashboard', () => {
  it('returns the counts and the seven-status breakdown as sent', async () => {
    server.use(dashboardOk())

    await expect(fetchDashboard()).resolves.toEqual(dashboardNormal)
  })

  it('accepts a new account where every number is 0', async () => {
    server.use(dashboardOk(dashboardZero))

    await expect(fetchDashboard()).resolves.toEqual(dashboardZero)
  })

  it('ignores fields it does not know', async () => {
    server.use(http.get('*/api/dashboard', () => HttpResponse.json({ success: true, data: { ...dashboardNormal, extra: 1 } })))

    await expect(fetchDashboard()).resolves.toEqual(dashboardNormal)
  })

  it.each([
    ['a missing counts object', { applicationsByStatus: dashboardNormal.applicationsByStatus }],
    ['a missing status', { ...dashboardNormal, applicationsByStatus: { SAVED: 3 } }],
    ['a negative count', { ...dashboardNormal, counts: { ...dashboardNormal.counts, saved: -1 } }],
    ['a count that is not a whole number', { ...dashboardNormal, counts: { ...dashboardNormal.counts, saved: 1.5 } }],
    ['a count sent as text', { ...dashboardNormal, counts: { ...dashboardNormal.counts, saved: '3' } }],
    ['an unknown status', { ...dashboardNormal, applicationsByStatus: { ...dashboardNormal.applicationsByStatus, ARCHIVED: 1 } }],
    ['no data at all', null],
  ])('rejects %s as INVALID_RESPONSE, so the page shows an error instead of crashing', async (_label, data) => {
    server.use(dashboardMalformed(data))

    const error: unknown = await fetchDashboard().catch((caught: unknown) => caught)

    expect(isApiError(error)).toBe(true)
    expect(error).toMatchObject({ code: 'INVALID_RESPONSE' })
  })

  it('passes a server error through with its own code', async () => {
    server.use(
      http.get('*/api/dashboard', () =>
        HttpResponse.json({ success: false, error: { code: 'INTERNAL_SERVER_ERROR', message: 'x' } }, { status: 500 }),
      ),
    )

    await expect(fetchDashboard()).rejects.toMatchObject({ status: 500, code: 'INTERNAL_SERVER_ERROR' })
  })
})

describe('dashboardKeys', () => {
  it('has one key, the one the roadmap says later stages invalidate', () => {
    expect(dashboardKeys.all).toEqual(['dashboard'])
  })
})
