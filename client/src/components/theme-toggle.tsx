import { Moon, Sun } from 'lucide-react'
import { useSyncExternalStore } from 'react'
import { Button } from '@/components/ui/button'
import { useLanguage } from '@/hooks/use-language'
import { resolveTheme, useUiStore } from '@/stores/ui-store'
import { cn } from '@/lib/utils'

const subscribeToOsTheme = (onChange: () => void) => {
  const media = window.matchMedia('(prefers-color-scheme: dark)')
  media.addEventListener('change', onChange)
  return () => media.removeEventListener('change', onChange)
}

/**
 * Light/dark switch for server-rendered pages (the landing), on the same UI store as the app's top bar. The server
 * can't know the theme, so the icon follows the `.dark` class (set before paint by the root boot script) and the
 * label settles right after hydration.
 */
export function ThemeToggle({ className }: { className?: string }) {
  const { content } = useLanguage()
  const theme = useUiStore((s) => s.theme)
  const setTheme = useUiStore((s) => s.setTheme)
  const isDark = useSyncExternalStore(subscribeToOsTheme, () => resolveTheme(theme) === 'dark', () => false)
  return (
    <Button
      type="button"
      variant="ghost"
      className={cn('size-11 rounded-full [&_svg]:size-5!', className)}
      aria-label={isDark ? content('Switch to light theme', 'লাইট থিমে যান') : content('Switch to dark theme', 'ডার্ক থিমে যান')}
      onClick={() => setTheme(isDark ? 'light' : 'dark')}
    >
      <Sun className="hidden dark:block" aria-hidden />
      <Moon className="dark:hidden" aria-hidden />
    </Button>
  )
}
