import { screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { StatusBoard } from '@/features/dashboard/status-board'
import { dashboardNormal, dashboardZero } from '@/test/dashboard-handlers'
import { renderWithTheme } from '@/test/render'
import { APPLICATION_STATUS_LABELS, APPLICATION_STATUSES } from '@/types/application-status'

const lanes = () => within(screen.getByRole('list', { name: 'Your tracker by status' })).getAllByRole('listitem')

describe('StatusBoard', () => {
  it('shows all seven statuses, in pipeline order', () => {
    renderWithTheme(<StatusBoard counts={dashboardNormal.applicationsByStatus} />)

    const labels = lanes().map((lane) => lane.getAttribute('data-lane'))
    expect(labels).toEqual([...APPLICATION_STATUSES])
    lanes().forEach((lane, index) => {
      const status = APPLICATION_STATUSES[index]
      if (status === undefined) throw new Error('more lanes than statuses')
      expect(lane).toHaveTextContent(APPLICATION_STATUS_LABELS[status])
    })
  })

  it('shows the count of each lane from its own status', () => {
    renderWithTheme(<StatusBoard counts={dashboardNormal.applicationsByStatus} />)

    const byStatus = (status: string) => lanes().find((lane) => lane.getAttribute('data-lane') === status)
    expect(byStatus('SAVED')).toHaveTextContent('3 jobs')
    expect(byStatus('APPLIED')).toHaveTextContent('2 jobs')
    expect(byStatus('INTERVIEW')).toHaveTextContent('1 job')
    expect(byStatus('OFFER')).toHaveTextContent('1 job')
    expect(byStatus('REJECTED')).toHaveTextContent('1 job')
  })

  it('says "job" for one and "jobs" for the others', () => {
    renderWithTheme(<StatusBoard counts={{ ...dashboardZero.applicationsByStatus, SAVED: 1, APPLIED: 2 }} />)

    const [saved, applied] = lanes()
    expect(saved).toHaveTextContent(/^Saved1 job$/)
    expect(applied).toHaveTextContent(/^Applied2 jobs$/)
  })

  it('shows an empty lane as "None", not as 0, and still lists it', () => {
    renderWithTheme(<StatusBoard counts={dashboardNormal.applicationsByStatus} />)

    const assessment = lanes().find((lane) => lane.getAttribute('data-lane') === 'ASSESSMENT')
    const withdrawn = lanes().find((lane) => lane.getAttribute('data-lane') === 'WITHDRAWN')
    expect(assessment).toHaveTextContent(/^Assessment\s*None$/)
    expect(withdrawn).toHaveTextContent(/^Withdrawn\s*None$/)
  })

  it('lists seven lanes even when every count is 0', () => {
    renderWithTheme(<StatusBoard counts={dashboardZero.applicationsByStatus} />)

    expect(lanes()).toHaveLength(7)
    expect(screen.getAllByText('None')).toHaveLength(7)
  })

  it('names each lane with text, so colour is never the only signal', () => {
    renderWithTheme(<StatusBoard counts={dashboardNormal.applicationsByStatus} />)

    for (const status of APPLICATION_STATUSES) {
      expect(screen.getByText(APPLICATION_STATUS_LABELS[status])).toBeInTheDocument()
    }
  })

  it('writes large counts in full', () => {
    renderWithTheme(<StatusBoard counts={{ ...dashboardZero.applicationsByStatus, SAVED: 12345 }} />)

    expect(lanes()[0]).toHaveTextContent('12345 jobs')
  })
})
