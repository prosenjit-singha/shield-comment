import { Link } from '@tanstack/react-router'
import { CircleAlert, Languages, ShieldCheck, WifiOff } from 'lucide-react'
import { useSyncExternalStore, type ComponentProps, type ReactNode } from 'react'
import GhostFibers from '@/components/ghost-fibers/GhostFibers'
import { LegalLinks } from '@/components/legal/legal-links'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { useLanguage } from '@/hooks/use-language'
import type { AuthFailure } from '@/lib/auth-errors'

/** Brand-side copy beside the form; each screen passes its own so the left column matches the task. */
export interface AuthAside {
  heading: string
  text: string
}

// The fibers draw glowing light on dark and coloured ink on light, so follow the `.dark` class on <html>.
const subscribeTheme = (onChange: () => void) => {
  const observer = new MutationObserver(onChange)
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] })
  return () => observer.disconnect()
}
const useDarkTheme = () =>
  useSyncExternalStore(subscribeTheme, () => document.documentElement.classList.contains('dark'), () => false)

/**
 * Shared frame for every auth screen (login, register, password reset, verify, invite): a rounded glass
 * frame over the GhostFibers backdrop, brand + screen copy on the left, the form card on the right.
 */
export function AuthScreen({
  title,
  description,
  footer,
  aside,
  children,
}: {
  title: string
  description: string
  footer: ReactNode
  aside?: AuthAside
  children: ReactNode
}) {
  const { language, toggleLanguage, content } = useLanguage()
  const dark = useDarkTheme()
  const copy = aside ?? {
    heading: content('Calm comment sections, every ad.', 'প্রতিটি অ্যাডে শান্ত কমেন্ট সেকশন।'),
    text: content(
      'ShieldComment hides bKash and Nagad scams, competitor poaching and abuse in Bangla, Banglish and English.',
      'ShieldComment বিকাশ-নগদ স্ক্যাম, প্রতিযোগীর কাস্টমার টানা আর গালাগালি লুকিয়ে রাখে: বাংলা, বাংলিশ ও ইংরেজিতে।',
    ),
  }
  return (
    <main className="min-h-svh p-2 sm:p-3">
      {/* No blur on the frame: a backdrop-filter here would stop the form card's own blur from reaching the fibers. */}
      <div className="glass relative isolate flex min-h-[calc(100svh-1rem)] flex-col overflow-hidden rounded-3xl backdrop-blur-none sm:min-h-[calc(100svh-1.5rem)]">
        <div aria-hidden className="pointer-events-none absolute inset-0 -z-10">
          <GhostFibers
            glowColor={dark ? '#3b82f6' : '#005cda'}
            secondaryColor={dark ? '#f43f5e' : '#c70037'}
            lightMode={!dark}
            brightness={dark ? 0.9 : 0.7}
            layers={3}
            twist={1.2}
            threads={64}
            fiberStyle="dots"
            depthOfField={0.85}
            hoverEffect="focus"
            speed={0.35}
            flow={0.3}
            particles={0.35}
            sparkle={0.4}
            glow={0.7}
            vignette={0.45}
            grain={0.04}
            intro
            mouseInteraction
          />
        </div>

        <div className="mx-auto grid w-full max-w-6xl flex-1 grid-cols-1 content-between gap-8 px-5 py-6 sm:px-10 sm:py-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,27rem)] lg:grid-rows-[auto_1fr_auto] lg:gap-x-16 xl:gap-x-24">
          <Link to="/" className="flex w-fit items-center gap-2 font-semibold tracking-tight lg:col-start-1 lg:row-start-1">
            <ShieldCheck className="size-6 text-primary" aria-hidden />
            <span>ShieldComment BD</span>
          </Link>

          <div className="hidden max-w-md self-center lg:col-start-1 lg:row-start-2 lg:block">
            <p className="text-4xl leading-[1.1] font-semibold tracking-tight text-balance xl:text-5xl">{copy.heading}</p>
            <p className="mt-5 text-lg text-pretty text-muted-foreground">{copy.text}</p>
          </div>

          <Card className="w-full gap-7 self-center rounded-3xl py-8 sm:py-10 lg:col-start-2 lg:row-span-3 lg:row-start-1 dark:bg-background/50">
            <CardHeader className="gap-2 px-6 sm:px-10">
              <CardTitle>
                <h1 className="text-2xl font-semibold tracking-tight text-balance sm:text-3xl">{title}</h1>
              </CardTitle>
              <CardDescription className="text-pretty">{description}</CardDescription>
            </CardHeader>
            <CardContent className="px-6 sm:px-10">{children}</CardContent>
            <CardFooter className="justify-center px-6 text-sm text-muted-foreground sm:px-10">{footer}</CardFooter>
          </Card>

          <div className="flex flex-wrap items-center justify-between gap-x-8 gap-y-3 text-sm text-muted-foreground lg:col-start-1 lg:row-start-3 lg:justify-start">
            <Button
              variant="ghost"
              size="sm"
              className="glass h-9 rounded-full px-3.5 text-foreground"
              onClick={toggleLanguage}
              aria-label={content('Switch to Bangla', 'ইংরেজিতে দেখুন')}
            >
              <Languages aria-hidden />
              {language === 'en' ? 'বাংলা' : 'English'}
            </Button>
            <LegalLinks className="gap-x-5" />
          </div>
        </div>
      </div>
    </main>
  )
}

/** Label + `rounded-full` input + its error (wired with aria-invalid / aria-describedby). */
export function FormField({
  id,
  label,
  error,
  hint,
  ...input
}: { id: string; label: string; error?: string; hint?: string } & Omit<ComponentProps<'input'>, 'id'>) {
  const describedBy = error ? `${id}-error` : hint ? `${id}-hint` : undefined
  return (
    <div className="flex flex-col gap-2">
      <Label htmlFor={id}>{label}</Label>
      <Input
        id={id}
        className="h-11 rounded-full px-4"
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy}
        {...input}
      />
      {error ? (
        <p id={`${id}-error`} className="px-4 text-xs text-destructive">
          {error}
        </p>
      ) : hint ? (
        <p id={`${id}-hint`} className="px-4 text-xs text-muted-foreground">
          {hint}
        </p>
      ) : null}
    </div>
  )
}

/** Form-level failure (role="alert"); `data-kind` names the `AuthFailure`. */
export function AuthAlert({ id, kind, children }: { id?: string; kind: AuthFailure; children: ReactNode }) {
  const Icon = kind === 'network' ? WifiOff : CircleAlert
  return (
    <div
      id={id}
      role="alert"
      data-kind={kind}
      className="flex items-start gap-2.5 rounded-2xl border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-foreground"
    >
      <Icon className="mt-0.5 size-4 shrink-0 text-destructive" aria-hidden />
      <p className="flex-1">{children}</p>
    </div>
  )
}
