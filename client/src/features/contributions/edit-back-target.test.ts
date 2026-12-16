import { describe, expect, it } from 'vitest'
import { editBackTarget } from '@/features/contributions/edit-back-target'

const ID = '665f1c2e9b1e8a0012345678'

describe('editBackTarget', () => {
  it('returns to the list with its search, filter and page', () => {
    expect(editBackTarget({ from: '/contributions?q=api&visibility=private&page=2' }, ID)).toEqual({
      to: '/contributions?q=api&visibility=private&page=2',
      label: 'Back to My contributions',
    })
    expect(editBackTarget({ from: '/contributions' }, ID).to).toBe('/contributions')
  })

  it('returns to the job page it came from, but only this job', () => {
    expect(editBackTarget({ from: `/jobs/${ID}` }, ID)).toEqual({ to: `/jobs/${ID}`, label: 'Back to the job' })
    expect(editBackTarget({ from: '/jobs/aaaaaaaaaaaaaaaaaaaaaaaa' }, ID).to).toBe('/contributions')
  })

  it('goes to the list for anything else, so state can never send someone elsewhere', () => {
    for (const state of [undefined, null, {}, { from: 42 }, { from: 'https://evil.example' }, { from: '//evil.example' }, { from: '/contributionsx' }, { from: '/explore' }]) {
      expect(editBackTarget(state, ID).to).toBe('/contributions')
    }
  })
})
