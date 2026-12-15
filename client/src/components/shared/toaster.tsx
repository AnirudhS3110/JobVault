import { Toaster as Sonner, type ToasterProps } from 'sonner'
import { useTheme } from '@/app/use-theme'

/**
 * The one toast host (mounted once in AppProviders). Toasts confirm or report an action the user just
 * took ("Signed out", "We couldn't sign you out"); a page that failed to load uses ErrorState instead.
 * Styled with the theme tokens and follows the light/dark choice.
 */
export function Toaster(props: ToasterProps) {
  const { resolvedTheme } = useTheme()

  return (
    <Sonner
      theme={resolvedTheme}
      position="bottom-right"
      style={
        {
          '--normal-bg': 'var(--popover)',
          '--normal-text': 'var(--popover-foreground)',
          '--normal-border': 'var(--border)',
          '--border-radius': 'var(--radius)',
        } as React.CSSProperties
      }
      {...props}
    />
  )
}
