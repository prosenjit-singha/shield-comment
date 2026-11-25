import { Link } from '@tanstack/react-router'
import type { ReactNode } from 'react'
import { Languages, LogOut, Moon, ShieldCheck, Sun } from 'lucide-react'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import { Button } from '@/components/ui/button'
import { useLanguage } from '@/hooks/use-language'
import { resolveTheme, useUiStore } from '@/stores/ui-store'

/**
 * `_app` top bar (M3-T9): logo, EN/BN switch (per-router store → `shield-lang` cookie), theme toggle,
 * the signed-in email and log-out. Sits directly on the page: glass 48px controls, opaque user pill. Navigation lives in `app-nav.tsx` (M6-T8).
 * `onSignOut` is omitted while impersonating: the banner's "Exit" is the only way out then.
 * `switcher` = the workspace switcher (M7-T11), next to the logo.
 */
export function AppTopBar({
  email,
  onSignOut,
  signingOut = false,
  switcher,
}: {
  email: string
  onSignOut?: () => void
  signingOut?: boolean
  switcher?: ReactNode
}) {
  const { language, toggleLanguage, content } = useLanguage()
  const theme = useUiStore((s) => s.theme)
  const setTheme = useUiStore((s) => s.setTheme)
  const isDark = resolveTheme(theme) === 'dark'

  return (
    <header className="mx-auto mt-4 flex h-12 w-full max-w-[1440px] items-center gap-2 px-4 sm:mt-6 sm:gap-3 sm:px-6">
      <Link to="/dashboard" className="flex shrink-0 items-center gap-2 rounded-full text-xl font-medium tracking-tight" aria-label="ShieldComment BD">
        <ShieldCheck className="size-7 text-primary" aria-hidden />
        <span className="hidden lg:inline">ShieldComment BD</span>
      </Link>
      {switcher}
      <div className="ml-auto flex min-w-0 items-center gap-2 sm:gap-3">
        <Button
          variant="glass"
          className="h-12 min-w-12 gap-2 px-0 sm:px-4 [&_svg]:size-5!"
          onClick={toggleLanguage}
          aria-label={content('Switch to Bangla', 'ইংরেজিতে দেখুন')}
        >
          <Languages strokeWidth={2.2} aria-hidden />
          <span className="hidden text-foreground sm:inline">{language === 'en' ? 'বাংলা' : 'English'}</span>
        </Button>
        <Button
          variant="glass"
          className="size-12 [&_svg]:size-5!"
          aria-label={isDark ? content('Switch to light theme', 'লাইট থিম') : content('Switch to dark theme', 'ডার্ক থিম')}
          onClick={() => setTheme(isDark ? 'light' : 'dark')}
        >
          {isDark ? <Sun strokeWidth={2.2} aria-hidden /> : <Moon strokeWidth={2.2} aria-hidden />}
        </Button>
        {/* User pill: same surface as an outline button, but nothing to click. */}
        <div
          className="hidden h-12 min-w-0 items-center gap-2.5 rounded-full bg-card pr-4 pl-1.5 text-sm font-medium text-card-foreground shadow-xs md:flex dark:bg-input/30 dark:inset-shadow-[0_1px_0_0_var(--glass-soft-top)]"
          title={email}
        >
          <Avatar className="size-9">
            <AvatarFallback className="bg-primary/15 text-xs font-semibold text-primary uppercase">{email.slice(0, 2)}</AvatarFallback>
          </Avatar>
          <span className="max-w-[14rem] truncate">{email}</span>
        </div>
        {onSignOut ? (
          <Button
            variant="glass"
            className="size-12 bg-destructive/10! text-destructive hover:bg-destructive/20! [&_svg]:size-5!"
            onClick={onSignOut}
            disabled={signingOut}
            aria-label={content('Log out', 'লগ আউট')}
            title={content('Log out', 'লগ আউট')}
          >
            <LogOut strokeWidth={2.2} aria-hidden />
          </Button>
        ) : null}
      </div>
    </header>
  )
}
