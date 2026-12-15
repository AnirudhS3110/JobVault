import { act, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { useTheme } from '@/app/use-theme'
import { readStoredTheme, THEME_STORAGE_KEY } from '@/lib/theme'
import { setSystemDark } from '@/test/browser-stubs'
import { renderWithTheme } from '@/test/render'

function Probe() {
  const { theme, resolvedTheme, setTheme } = useTheme()
  return (
    <>
      <p>
        choice:{theme} drawn:{resolvedTheme}
      </p>
      <button onClick={() => setTheme('dark')}>dark</button>
      <button onClick={() => setTheme('light')}>light</button>
      <button onClick={() => setTheme('system')}>system</button>
    </>
  )
}

const isDark = () => document.documentElement.classList.contains('dark')

describe('readStoredTheme', () => {
  it('defaults to system when nothing is saved', () => {
    expect(readStoredTheme()).toBe('system')
  })

  it('ignores a saved value that is not a theme', () => {
    window.localStorage.setItem(THEME_STORAGE_KEY, 'purple')
    expect(readStoredTheme()).toBe('system')
  })

  it('falls back to system when storage cannot be read', () => {
    const getItem = vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('blocked')
    })
    expect(readStoredTheme()).toBe('system')
    getItem.mockRestore()
  })
})

describe('ThemeProvider', () => {
  it('starts on the saved choice', () => {
    window.localStorage.setItem(THEME_STORAGE_KEY, 'dark')
    renderWithTheme(<Probe />)

    expect(screen.getByText('choice:dark drawn:dark')).toBeInTheDocument()
    expect(isDark()).toBe(true)
  })

  it('applies and saves a new choice', async () => {
    renderWithTheme(<Probe />)
    expect(isDark()).toBe(false)

    await userEvent.click(screen.getByRole('button', { name: 'dark' }))
    expect(isDark()).toBe(true)
    expect(window.localStorage.getItem(THEME_STORAGE_KEY)).toBe('dark')

    await userEvent.click(screen.getByRole('button', { name: 'light' }))
    expect(isDark()).toBe(false)
    expect(window.localStorage.getItem(THEME_STORAGE_KEY)).toBe('light')
  })

  it('follows the operating system while the choice is system, and stops when it is not', () => {
    renderWithTheme(<Probe />)
    expect(isDark()).toBe(false)

    act(() => setSystemDark(true))
    expect(isDark()).toBe(true)
    expect(screen.getByText('choice:system drawn:dark')).toBeInTheDocument()
  })

  it('ignores the operating system once the user chose light or dark', async () => {
    renderWithTheme(<Probe />)
    await userEvent.click(screen.getByRole('button', { name: 'light' }))

    act(() => setSystemDark(true))
    expect(isDark()).toBe(false)
  })

  it('still applies the choice when storage is blocked', async () => {
    const setItem = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('blocked')
    })
    renderWithTheme(<Probe />)

    await userEvent.click(screen.getByRole('button', { name: 'dark' }))
    expect(isDark()).toBe(true)
    setItem.mockRestore()
  })
})
