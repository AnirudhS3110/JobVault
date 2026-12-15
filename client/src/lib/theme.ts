/** The theme choice. `system` follows the operating system's light/dark setting. */
export type Theme = 'light' | 'dark' | 'system'

export const THEMES: readonly Theme[] = ['light', 'dark', 'system']
export const THEME_STORAGE_KEY = 'jobvault.theme'

const DARK_QUERY = '(prefers-color-scheme: dark)'

export function isTheme(value: unknown): value is Theme {
  return value === 'light' || value === 'dark' || value === 'system'
}

/** The saved choice, or `system` when nothing valid is saved or storage is unavailable (private mode, blocked). */
export function readStoredTheme(): Theme {
  try {
    const value = window.localStorage.getItem(THEME_STORAGE_KEY)
    return isTheme(value) ? value : 'system'
  } catch {
    return 'system'
  }
}

/** Saving is best effort: a blocked storage must not break the app, the choice then lasts until reload. */
export function storeTheme(theme: Theme): void {
  try {
    window.localStorage.setItem(THEME_STORAGE_KEY, theme)
  } catch {
    // Intentionally ignored: see the comment above. The theme is still applied for this page view.
  }
}

export function systemPrefersDark(): boolean {
  return window.matchMedia(DARK_QUERY).matches
}

/** Turns a choice into what is drawn: `system` resolves to the OS setting. */
export function resolveTheme(theme: Theme): 'light' | 'dark' {
  if (theme === 'system') return systemPrefersDark() ? 'dark' : 'light'
  return theme
}

/** Sets or clears the `.dark` class on <html> (index.css defines both palettes). */
export function applyTheme(theme: Theme): void {
  document.documentElement.classList.toggle('dark', resolveTheme(theme) === 'dark')
}

export const SYSTEM_THEME_QUERY = DARK_QUERY
