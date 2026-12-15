import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import { ThemeContext, type ThemeState } from '@/app/theme-context'
import { applyTheme, readStoredTheme, resolveTheme, storeTheme, SYSTEM_THEME_QUERY, type Theme } from '@/lib/theme'

/**
 * Holds the theme choice (light, dark or system), saves it in localStorage and keeps the `.dark` class
 * on <html> in step with it. While the choice is `system` it follows the OS setting live.
 */
export function ThemeProvider({ children }: { children: ReactNode }) {
  const [theme, setThemeState] = useState<Theme>(readStoredTheme)
  const [resolvedTheme, setResolvedTheme] = useState<'light' | 'dark'>(() => resolveTheme(theme))

  useEffect(() => {
    const sync = () => {
      applyTheme(theme)
      setResolvedTheme(resolveTheme(theme))
    }
    sync()
    if (theme !== 'system') return undefined

    const query = window.matchMedia(SYSTEM_THEME_QUERY)
    query.addEventListener('change', sync)
    return () => query.removeEventListener('change', sync)
  }, [theme])

  const setTheme = useCallback((next: Theme) => {
    storeTheme(next)
    setThemeState(next)
  }, [])

  const value = useMemo<ThemeState>(() => ({ theme, resolvedTheme, setTheme }), [theme, resolvedTheme, setTheme])

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>
}
