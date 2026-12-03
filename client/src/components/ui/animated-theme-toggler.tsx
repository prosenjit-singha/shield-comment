import { Monitor, Moon, Sun } from 'lucide-react'
import { useSyncExternalStore, type ComponentProps, type MouseEvent } from 'react'
import { flushSync } from 'react-dom'
import { Button } from '@/components/ui/button'
import { useLanguage } from '@/hooks/use-language'
import { resolveTheme, useUiStore, type Theme } from '@/stores/ui-store'

const NEXT: Record<Theme, Theme> = { light: 'dark', dark: 'system', system: 'light' }
const ICON = { light: Sun, dark: Moon, system: Monitor } as const
const DURATION = 400

const getTheme = () => useUiStore.getState().theme
const getServerTheme = (): Theme => 'system'

/**
 * One icon button that cycles light → dark → system. The icon shows the current choice; the label names the next.
 * A real dark/light flip reveals the new theme in a circle from the button (View Transitions API, see globals.css).
 * The server can't read the stored theme, so it renders 'system' and the icon settles right after hydration.
 */
export function AnimatedThemeToggler({ className, ...props }: Omit<ComponentProps<typeof Button>, 'onClick' | 'children'>) {
  const { content } = useLanguage()
  const theme = useSyncExternalStore(useUiStore.subscribe, getTheme, getServerTheme)
  const next = NEXT[theme]
  const Icon = ICON[theme]
  const label = {
    light: content('Switch to light theme', 'লাইট থিমে যান'),
    dark: content('Switch to dark theme', 'ডার্ক থিমে যান'),
    system: content('Use system theme', 'সিস্টেম থিম ব্যবহার করুন'),
  }[next]

  const toggle = (event: MouseEvent<HTMLButtonElement>) => {
    const root = document.documentElement
    if (root.dataset.themeVt) return
    const toDark = resolveTheme(next) === 'dark'
    const apply = () => {
      useUiStore.getState().setTheme(next)
      // ThemeSync sets the class in an effect; set it now so the transition snapshots the new theme.
      root.classList.toggle('dark', toDark)
    }
    if (
      toDark === root.classList.contains('dark') ||
      typeof document.startViewTransition !== 'function' ||
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      apply()
      return
    }

    // Percentages, not px: Chrome mis-scales px clip-paths on fractional display scales (magicui #989).
    const { left, top, width, height } = event.currentTarget.getBoundingClientRect()
    const x = left + width / 2
    const y = top + height / 2
    const w = window.innerWidth
    const h = window.innerHeight
    const radius = Math.hypot(Math.max(x, w - x), Math.max(y, h - y)) / (Math.hypot(w, h) / Math.SQRT2)
    const at = `at ${(x / w) * 100}% ${(y / h) * 100}%`
    const clipPath = [`circle(0% ${at})`, `circle(${radius * 100}% ${at})`]

    root.dataset.themeVt = 'active'
    // Pinned in CSS too, so Firefox doesn't paint the new theme unclipped before the animation starts.
    root.style.setProperty('--theme-vt-from', clipPath[0]!)
    const transition = document.startViewTransition(() => flushSync(apply))
    transition.ready
      .then(() => {
        root.animate({ clipPath }, { duration: DURATION, easing: 'ease-in-out', fill: 'forwards', pseudoElement: '::view-transition-new(root)' })
      })
      .catch(() => {})
    transition.finished
      .finally(() => {
        delete root.dataset.themeVt
        root.style.removeProperty('--theme-vt-from')
      })
      .catch(() => {})
  }

  return (
    <Button type="button" className={className} aria-label={label} title={label} onClick={toggle} {...props}>
      <Icon aria-hidden />
    </Button>
  )
}
