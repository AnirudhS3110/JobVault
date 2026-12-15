import { createContext } from 'react'
import type { Theme } from '@/lib/theme'

export interface ThemeState {
  /** What the user chose (`system` follows the OS). */
  theme: Theme
  /** What is drawn right now. */
  resolvedTheme: 'light' | 'dark'
  setTheme: (theme: Theme) => void
}

export const ThemeContext = createContext<ThemeState | null>(null)
