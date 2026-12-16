import { screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { meSignedIn } from '@/test/auth-handlers'
import { server } from '@/test/msw-server'
import { renderApp } from '@/test/render'
import { APPLICATION_STATUS_LABELS } from '@/types/application-status'

describe('component gallery (development only)', () => {
  it('shows every shared block inside the shell', async () => {
    server.use(meSignedIn())
    renderApp('/dev/components')

    expect(await screen.findByRole('heading', { level: 1, name: 'Component gallery' })).toBeInTheDocument()
    for (const label of Object.values(APPLICATION_STATUS_LABELS)) {
      expect(screen.getAllByText(label).length).toBeGreaterThan(0)
    }
    expect(screen.getByRole('navigation', { name: 'Pagination' })).toBeInTheDocument()
    expect(screen.getAllByRole('alert')).toHaveLength(2)
    expect(screen.getByRole('navigation', { name: 'Main' })).toBeInTheDocument()
    expect(screen.getByText('Unknown contributor')).toBeInTheDocument()
    expect(screen.getByRole('textbox', { name: 'Skills' })).toBeInTheDocument()
    expect(screen.getByRole('list', { name: 'Added skills' })).toHaveTextContent('Node.jsMongoDB')
    expect(screen.getAllByRole('link', { name: /opens in a new tab/ })).toHaveLength(2)
  })
})
