import NumberFlow from '@number-flow/react'
import { useQuery } from '@tanstack/react-query'
import { Link } from '@tanstack/react-router'
import {
  ArrowRight,
  Check,
  ChevronDown,
  EyeOff,
  Link2,
  MessageCircleQuestion,
  PlugZap,
  ShieldAlert,
  ShieldCheck,
  SlidersHorizontal,
  X,
} from 'lucide-react'
import { Accordion } from '@animate-ui/react/primitives/base-ui/accordion'
import { MotionConfig, motion, type MotionProps } from 'motion/react'
import { lazy, Suspense, useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { LanguagePill } from '@/components/language-pill'
import WakeSlider from '@/components/wake-slider/WakeSlider'
import { SplitText } from '@/components/landing/split-text'
import GlassIcon from '@/components/glass-icon/GlassIcon'
import { AnimatedThemeToggler } from '@/components/ui/animated-theme-toggler'
import { LegalLinks } from '@/components/legal/legal-links'
import { FacebookIcon } from '@/components/meta/brand-icons'
import { IntervalSwitch, PlanCard } from '@/components/plans/plan-card'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { useLanguage } from '@/hooks/use-language'
import type { SubscriptionInterval } from '@/lib/billing-summary'
import {
  AD_SPEND,
  agencyPlan,
  landingPlansQueryOptions,
  lowestMonthlyPrice,
  LOST_PERCENT,
  protectedSales,
  ROAS_ASSUMED,
  trialPlan,
} from '@/lib/landing'
import { formatNumber, formatTaka, planButtonShimmer, planButtonVariant, type PublicPlan } from '@/lib/plans'
import { LANDING_FAQ, PUBLIC_PAGES, type FaqGroup } from '@/lib/seo'
import { cn } from '@/lib/utils'

/**
 * Landing for `/` (en) and `/bn` (bn), server-rendered (spec: docs/landing/home/spec.md): navbar, hero with
 * the comment simulator, platforms band, problem bento + ROAS calculator, how it works, comparison, live
 * pricing, FAQ, closing CTA. Language is fixed by the URL (root `beforeLoad`). Everything works without JS:
 * pricing prints both intervals, FAQ answers stay in the HTML (`hiddenUntilFound`), the simulator's SSR HTML is its end state.
 * No motion library here: the simulator is CSS-only and Lenis loads after first paint.
 */
export function LandingPage() {
  const { language } = useLanguage()
  useReveal()

  // Smooth (Lenis) scrolling on the landing only, incl. #anchor links; skipped for reduced motion. Loaded on the
  // first wheel, key or pointer input, so it never competes with the first paint (spec T7, B1).
  useEffect(() => {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return
    let lenis: { destroy: () => void } | undefined
    let cancelled = false
    const events = ['wheel', 'keydown', 'pointerdown', 'touchstart'] as const
    const start = () => {
      for (const e of events) window.removeEventListener(e, start)
      void import('lenis').then(({ default: Lenis }) => {
        if (!cancelled) lenis = new Lenis({ autoRaf: true, anchors: true })
      })
    }
    for (const e of events) window.addEventListener(e, start, { passive: true })
    return () => {
      cancelled = true
      for (const e of events) window.removeEventListener(e, start)
      lenis?.destroy()
    }
  }, [])

  return (
    <div className={cn('flex min-h-svh flex-col bg-background pb-[calc(5rem+env(safe-area-inset-bottom))] md:pb-0', language === 'en' && 'font-latin')}>
      <Navbar />
      <main className="flex flex-col">
        <Hero />
        <Problem />
        <HowItWorks />
        <Comparison />
        <Pricing />
        <Faq />
        <FooterCta />
      </main>
      <MobileCtaBar />
    </div>
  )
}

/**
 * One observer for every reveal trigger (`.reveal`, `.reveal-stagger`, `.reveal-group`; CSS in globals.css). Only
 * triggers fully below the fold are hidden, and only after hydration, so nothing on screen flashes and SSR / no-JS
 * users see everything. A trigger plays once when it is ~15% into the viewport, then is unobserved (never replays).
 */
function useReveal() {
  useEffect(() => {
    if (typeof IntersectionObserver === 'undefined' || matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue
          ;(entry.target as HTMLElement).dataset.reveal = 'play'
          observer.unobserve(entry.target)
        }
      },
      { rootMargin: '0px 0px -15% 0px' },
    )
    for (const el of document.querySelectorAll<HTMLElement>('.reveal, .reveal-stagger, .reveal-group')) {
      if (el.dataset.reveal === 'play' || el.getBoundingClientRect().top < innerHeight) continue
      el.dataset.reveal = 'hidden'
      observer.observe(el)
    }
    return () => observer.disconnect()
  }, [])
}

const CTA_CLASS = 'h-11 px-5 text-sm'
/** Flat item card (reference: WorkOS Atlas): a quiet grey fill, no glass, no shadow. */
const FLAT_CARD = 'bg-muted/60 shadow-none'
/** Soft primary tint rising from a section's bottom edge (reference: WorkOS Atlas hero). Only the hero and how it works. */
const TINT = 'bg-linear-to-t to-transparent'

/** Section titles: large, medium weight, tight tracking (Latin only; Bangla needs its normal spacing). */
function titleClass(bn: boolean) {
  return cn(
    'text-4xl font-semibold text-balance sm:text-5xl lg:text-[3.25rem]',
    bn ? 'leading-tight tracking-normal' : 'leading-[1.08] tracking-[-0.04em]',
  )
}
/** Full-strength primary CTA (spec T2): bigger, bolder, same `bg-cta` blue. */
const PRIMARY_CTA_CLASS = 'h-12 px-7 text-base font-semibold has-data-[icon=inline-end]:pr-6'

/**
 * Trial-aware CTA copy from the plans the route loader already fetched (server-rendered, so no layout shift).
 * The label never names a plan, so it stays true whichever plan carries the trial.
 */
function useOffer() {
  const { content } = useLanguage()
  const plans = useQuery(landingPlansQueryOptions).data?.items ?? []
  const trial = trialPlan(plans)?.trial ?? null
  const minPrice = lowestMonthlyPrice(plans)
  return {
    trial,
    minPrice,
    label: trial
      ? content(`Start your free ${trial.days}-day trial`, `${formatNumber(trial.days, 'bn')} দিনের ফ্রি ট্রায়াল শুরু করুন`)
      : content('Create your free account', 'ফ্রি অ্যাকাউন্ট খুলুন'),
    shortLabel: trial ? content('Start free trial', 'ফ্রি ট্রায়াল শুরু করুন') : content('Sign up free', 'ফ্রি সাইন আপ'),
    note: trial ? content('No payment needed', 'কোনো পেমেন্ট লাগবে না') : content('Pay only when you choose a plan', 'প্ল্যান বেছে নিলে তবেই পেমেন্ট'),
    priceLine:
      minPrice === null
        ? null
        : content(
            `Plans from ${formatTaka(minPrice, 'en')}/month`,
            `প্ল্যান ${formatTaka(minPrice, 'bn')}/মাস থেকে`,
          ),
  }
}

/** The page's one primary action (hero, how it works, closing band): trial-aware label, objection killer under it. */
function PrimaryCta({ cta, className, noteClassName }: { cta: string; className?: string; noteClassName?: string }) {
  const offer = useOffer()
  return (
    <>
      <Button size="lg" asChild className={cn(PRIMARY_CTA_CLASS, className)}>
        <Link to="/register" data-cta={cta}>
          {offer.label}
          <ArrowRight data-icon="inline-end" aria-hidden />
        </Link>
      </Button>
      <p className={cn('text-sm text-muted-foreground', noteClassName)}>{offer.note}</p>
    </>
  )
}

function Section({
  id,
  title,
  eyebrow,
  intro,
  children,
  className,
}: {
  id: string
  title: string
  eyebrow?: string
  intro?: string
  children: ReactNode
  className?: string
}) {
  const bn = useLanguage().language === 'bn'
  const headingId = `${id}-title`
  return (
    <section id={id} aria-labelledby={headingId} className={cn('scroll-mt-20 px-4 py-20 sm:px-6 sm:py-32', className)}>
      <div className="mx-auto flex w-full max-w-6xl flex-col gap-12 sm:gap-16">
        <header className="reveal-group mx-auto flex max-w-3xl flex-col items-center gap-4 text-center">
          {eyebrow ? (
            <p className="text-sm font-medium text-primary">
              <SplitText text={eyebrow} bn={bn} />
            </p>
          ) : null}
          <h2 id={headingId} className={titleClass(bn)}>
            <SplitText text={title} bn={bn} delay={eyebrow ? 250 : 0} />
          </h2>
          {intro ? (
            <p className="mx-auto max-w-xl text-lg text-pretty text-muted-foreground">
              <SplitText text={intro} bn={bn} delay={eyebrow ? 900 : 650} />
            </p>
          ) : null}
        </header>
        {children}
      </div>
    </section>
  )
}

function Navbar() {
  const { language, content } = useLanguage()
  const offer = useOffer()
  const links = [
    { href: '#how-it-works', label: content('How it works', 'যেভাবে কাজ করে') },
    { href: '#pricing', label: content('Pricing', 'মূল্য') },
    { href: '#faq', label: content('FAQ', 'প্রশ্নোত্তর') },
  ]
  return (
    <header className="sticky top-0 z-40 border-b border-border/60 bg-background/80 backdrop-blur-md">
      <div className="mx-auto flex h-16 w-full max-w-6xl items-center gap-2 px-4 sm:gap-3 sm:px-6">
        <Link to={language === 'bn' ? '/bn' : '/'} className="flex shrink-0 items-center gap-2 font-semibold whitespace-nowrap">
          <ShieldCheck className="size-6 text-primary" aria-hidden />
          <span>ShieldComment BD</span>
        </Link>
        <nav aria-label={content('Sections', 'বিভাগ')} className="ml-6 hidden items-center gap-5 text-sm text-muted-foreground lg:flex">
          {links.map((link) => (
            <a key={link.href} href={link.href} className="hover:text-foreground">
              {link.label}
            </a>
          ))}
        </nav>
        <div className="ml-auto flex items-center gap-1 sm:gap-2">
          {/* 768–1023: pricing stays one tap away without the full section links (audit M4). */}
          <a href="#pricing" className="hidden h-11 items-center px-2 text-sm text-muted-foreground hover:text-foreground md:inline-flex lg:hidden">
            {content('Pricing', 'মূল্য')}
          </a>
          <LanguagePill />
          <AnimatedThemeToggler variant="ghost" className="size-11 rounded-full [&_svg]:size-5!" />
          {/* Below md, Log in lives in the bottom bar, so the wordmark keeps one line at 375 (audit M-A). */}
          <Button variant="outline" size="lg" asChild className="hidden h-11 px-4 md:inline-flex">
            <Link to="/login">{content('Log in', 'লগ ইন')}</Link>
          </Button>
          <Button variant="default" size="lg" asChild className={cn(CTA_CLASS, 'hidden md:inline-flex')}>
            <Link to="/register" data-cta="nav">
              {offer.shortLabel}
            </Link>
          </Button>
        </div>
      </div>
    </header>
  )
}

/** Sample comments for the simulator: what real Page comments look like, the same in both languages. */
const SIMULATED = [
  { author: 'Rafi Ahmed', text: 'Bkash e 500 tk send koren, iPhone free pathabo! Call 01XXXXXXXXX', kind: 'scam' },
  { author: 'Deal Hub BD', text: 'Ekhane dam beshi, amader page e 30% kom 👉 bit.ly/xyz', kind: 'poach' },
  { author: 'Nusrat Jahan', text: 'Apu ei dress ta XL size e ache? Dam koto?', kind: 'buyer' },
] as const

function Hero() {
  const { language, content } = useLanguage()
  const offer = useOffer()
  const bn = language === 'bn'
  return (
    <section
      aria-labelledby="hero-title"
      className={cn('relative isolate overflow-x-clip px-4 pt-12 pb-16 sm:px-6 sm:pt-20 sm:pb-24', TINT, 'from-primary/12')}
    >
      {/* Centred typeframe: headline, description, one CTA, how to pay. The H1 and subhead reveal character by character
          on load (CSS only, `.reveal-load`); the CTA and payment row stay static so the action is there at once. */}
      <div className="reveal-load mx-auto flex w-full max-w-4xl flex-col items-center gap-6 text-center">
        <h1
          id="hero-title"
          className={cn(
            'font-semibold text-balance',
            bn
              ? 'text-3xl leading-tight tracking-normal sm:text-5xl lg:text-6xl'
              : 'text-4xl leading-[1.04] tracking-[-0.045em] sm:text-6xl lg:text-7xl',
          )}
        >
          <SplitText text={content('Stop bKash scam comments from stealing your ad sales', 'বিকাশ স্ক্যাম কমেন্টে আর অ্যাডের সেল হারাবেন না')} bn={bn} />
          {/* The audience line lost its visible pill; "F-commerce" appears nowhere else, so it stays for search and screen readers. */}
          <span className="sr-only">{content(' — for F-commerce shops in Bangladesh', ' — বাংলাদেশের এফ-কমার্স দোকানের জন্য')}</span>
        </h1>
        <p className={cn('max-w-2xl text-pretty text-muted-foreground', bn ? 'text-lg leading-relaxed' : 'text-base sm:text-lg')}>
          <SplitText
            bn={bn}
            delay={650}
            text={content(
              'ShieldComment hides scam, rival-link and abusive comments on your Facebook and Instagram ads as soon as they’re posted, and keeps real buyer questions visible. It reads Bangla, Banglish and English.',
              'ShieldComment আপনার ফেসবুক ও ইনস্টাগ্রাম অ্যাডের স্ক্যাম, প্রতিযোগীর লিংক আর গালিগালাজের কমেন্ট পোস্ট হওয়ার সাথে সাথেই লুকিয়ে দেয়, আসল ক্রেতার প্রশ্ন রেখে দেয়। বাংলা, বাংলিশ ও ইংরেজি বোঝে।',
            )}
          />
        </p>
        <div className="flex w-full flex-col items-stretch gap-2 sm:w-auto sm:items-center">
          <PrimaryCta cta="hero-primary" className="w-full sm:w-auto" noteClassName="mt-1" />
        </div>
        <PaymentRow priceLine={offer.priceLine} />
      </div>
      <div className="relative mx-auto mt-14 w-full max-w-5xl sm:mt-20">
        <HeroGlow />
        {/* Screen content is a stand-in until the final product shot is chosen. */}
        <MacbookMockup>
          <div className="flex size-full items-center justify-center bg-muted/50 p-12">
            <div className="w-full max-w-xl">
              <CommentSimulator />
            </div>
          </div>
        </MacbookMockup>
      </div>
    </section>
  )
}

/** Official payment artwork (client/public/payments). Nagad stays a text chip until its logo file is supplied. */
const PAYMENT_LOGOS: { name: string; src?: string; width?: number; height?: number; className?: string }[] = [
  { name: 'bKash', src: '/payments/bkash.svg', width: 1434, height: 624, className: 'h-6' },
  { name: 'Nagad' },
  { name: 'Visa', src: '/payments/visa.svg', width: 1000, height: 325, className: 'h-3.5' },
  { name: 'Mastercard', src: '/payments/mastercard.svg', width: 1000, height: 618, className: 'h-6' },
]

function PaymentRow({ priceLine }: { priceLine: string | null }) {
  const { content } = useLanguage()
  return (
    <div className="flex flex-col items-center gap-3 text-sm text-muted-foreground">
      {priceLine ? <p>{priceLine}</p> : null}
      <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-2">
        <span>{content('Pay with', 'পেমেন্ট করুন')}</span>
        <ul data-testid="payment-methods" aria-label={content('Payment methods', 'পেমেন্টের মাধ্যম')} className="flex flex-wrap items-center justify-center gap-2">
          {/* White chips in both themes: the logos are drawn for a light background. */}
          {PAYMENT_LOGOS.map((logo) => (
            <li key={logo.name} className="flex h-9 min-w-16 items-center justify-center rounded-lg bg-white px-3 ring-1 ring-black/10">
              {logo.src ? (
                <img src={logo.src} alt={logo.name} width={logo.width} height={logo.height} decoding="async" className={cn('w-auto', logo.className)} />
              ) : (
                <span className="text-sm font-semibold text-neutral-800">{logo.name}</span>
              )}
            </li>
          ))}
        </ul>
      </div>
      <p className="flex items-center gap-2 text-xs">
        {content('Secured by', 'সুরক্ষিত পেমেন্ট:')}
        <img src="/payments/sslcommerz.svg" alt="SSLCommerz" width={350} height={67} decoding="async" className="h-4 w-auto" />
      </p>
    </div>
  )
}

/**
 * CSS MacBook. The screen holds a fixed 1024×640 desktop canvas scaled to the lid's width, so any UI inside looks like
 * a real app at every breakpoint (`tan(atan2(100cqw, 1024px))` turns the width ratio into a unitless scale).
 */
function MacbookMockup({ children }: { children: ReactNode }) {
  return (
    <div className="relative mx-auto w-full max-w-4xl">
      <div className="relative rounded-t-[0.9rem] bg-neutral-900 p-[1.8%] pb-[2.4%] shadow-2xl ring-1 ring-white/10 sm:rounded-t-[1.5rem]">
        <span className="absolute top-[0.6%] left-1/2 size-1 -translate-x-1/2 rounded-full bg-neutral-700 sm:top-[0.9%] sm:size-1.5" />
        <div className="@container relative aspect-[16/10] overflow-hidden rounded-[0.25rem] bg-background sm:rounded-md">
          <div className="absolute top-0 left-0 h-[640px] w-[1024px] origin-top-left" style={{ transform: 'scale(tan(atan2(100cqw, 1024px)))' }}>
            {children}
          </div>
        </div>
      </div>
      {/* Base: wider than the lid, with the thumb notch. */}
      <div className="relative left-1/2 h-3 w-[116%] -translate-x-1/2 rounded-b-[0.9rem] bg-linear-to-b from-neutral-300 to-neutral-500 sm:h-5 sm:rounded-b-[1.4rem] dark:from-neutral-600 dark:to-neutral-800">
        <span className="absolute top-0 left-1/2 h-[40%] w-[14%] -translate-x-1/2 rounded-b-md bg-neutral-400 dark:bg-neutral-700" />
      </div>
    </div>
  )
}

const FlutedGlow = lazy(() => import('@/components/landing/fluted-glow').then((m) => ({ default: m.FlutedGlow })))

/** Hoplite-style fluted-glass light behind the MacBook. Mounted once the browser is idle, so it never delays the LCP. */
function HeroGlow() {
  const [ready, setReady] = useState(false)
  useEffect(() => {
    if ('requestIdleCallback' in window) {
      const id = requestIdleCallback(() => setReady(true), { timeout: 2000 })
      return () => cancelIdleCallback(id)
    }
    const id = setTimeout(() => setReady(true), 500)
    return () => clearTimeout(id)
  }, [])
  return (
    <div
      aria-hidden
      className="pointer-events-none absolute top-[-30%] bottom-0 left-1/2 -z-10 w-[170%] -translate-x-1/2 [mask-image:radial-gradient(closest-side,black_70%,transparent)]"
    >
      {ready ? (
        <Suspense fallback={null}>
          <FlutedGlow className="size-full" />
        </Suspense>
      ) : null}
    </div>
  )
}

function CommentSimulator() {
  const { content } = useLanguage()
  const verdict = {
    scam: { label: content('Scam · hidden', 'স্ক্যাম · লুকানো হয়েছে'), tone: 'bg-secondary/10 text-secondary', chip: 'sim-step-1', strike: 'sim-step-2' },
    poach: {
      label: content('Competitor poaching · hidden', 'কাস্টমার টানা · লুকানো হয়েছে'),
      tone: 'bg-secondary/10 text-secondary',
      chip: 'sim-step-3',
      strike: 'sim-step-4',
    },
    buyer: { label: content('Buyer question · kept', 'ক্রেতার প্রশ্ন · রাখা হয়েছে'), tone: 'bg-primary/10 text-primary', chip: 'sim-step-5', strike: '' },
  } as const
  return (
    <Card
      variant="solid"
      role="figure"
      aria-label={content('Example: how ShieldComment sorts ad comments', 'উদাহরণ: ShieldComment কীভাবে অ্যাডের কমেন্ট বাছাই করে')}
      className="mx-auto min-h-[26rem] w-full max-w-2xl gap-4 rounded-3xl p-5 shadow-lg sm:p-6 lg:min-h-[22rem] lg:max-w-none"
    >
      <div className="flex items-center justify-between text-xs text-muted-foreground">
        <span className="flex items-center gap-2 font-medium text-foreground">
          <FacebookIcon className="size-4 text-primary" />
          {content('Your ad · comments', 'আপনার অ্যাড · কমেন্ট')}
        </span>
        <span>{content('Example', 'উদাহরণ')}</span>
      </div>
      <ul className="flex flex-col gap-3">
        {SIMULATED.map((comment) => {
          const hidden = comment.kind !== 'buyer'
          const v = verdict[comment.kind]
          return (
            <li key={comment.author} className="flex flex-col gap-2 rounded-2xl bg-muted p-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-medium">{comment.author}</span>
                <span className={cn('sim-chip inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium', v.tone, v.chip)}>
                  {hidden ? <EyeOff className="size-3" aria-hidden /> : <ShieldCheck className="size-3" aria-hidden />}
                  {v.label}
                </span>
              </div>
              <p className={cn('text-sm', hidden && cn('sim-strike text-muted-foreground line-through decoration-secondary/60', v.strike))}>{comment.text}</p>
              {hidden ? null : (
                <p className="sim-reply sim-step-6 ml-4 rounded-2xl bg-primary px-3 py-2 text-sm text-primary-foreground">
                  {content('Auto-reply: Yes, XL is in stock! Check your inbox for the price.', 'অটো-রিপ্লাই: জি আপু, XL আছে! দাম ইনবক্সে পাঠাচ্ছি।')}
                </p>
              )}
            </li>
          )
        })}
      </ul>
    </Card>
  )
}

/** Glass tiles for the problem and how-it-works cards. Hex, not tokens: the plate is drawn on a canvas. */
const GLASS_PINK = 'linear-gradient(135deg, #ff5c8a, #c70037)' // brand fuchsia (--secondary)
const GLASS_BLUE = 'linear-gradient(135deg, #4d9bff, #005cda)' // Meta blue (--primary)
const GLASS_PROPS = { size: 52, tilt: 18, hover: 'lift', labels: 'none' } as const

/** S3: three problem tiles, then the ROAS calculator across the row. */
function Problem() {
  const { content } = useLanguage()
  const tiles = [
    {
      icon: ShieldAlert,
      title: content('“Send money first” scams?', '“আগে টাকা পাঠান” স্ক্যাম?'),
      body: content(
        'Fake bKash and Nagad offers and phone numbers get hidden as soon as they’re posted, whether they’re written in Bangla, Banglish or English.',
        'বিকাশ-নগদের ভুয়া অফার আর ফোন নম্বর পোস্ট হওয়ার সাথে সাথেই লুকানো হয়, বাংলা, বাংলিশ বা ইংরেজি যেভাবেই লেখা হোক।',
      ),
    },
    {
      icon: Link2,
      title: content('Rival pages poaching your buyers?', 'প্রতিযোগী পেজ ক্রেতা টেনে নিচ্ছে?'),
      body: content(
        '“Cheaper here” links under your paid ads are hidden before your buyers click away.',
        'আপনার পেইড অ্যাডের নিচে “এখানে কম দাম” লিংক লুকানো হয়, ক্রেতা চলে যাওয়ার আগেই।',
      ),
    },
    {
      icon: MessageCircleQuestion,
      title: content('Buyer questions getting buried?', 'ক্রেতার প্রশ্ন চাপা পড়ছে?'),
      body: content(
        'Real “price koto?” questions stay visible and can get an automatic reply from your Page.',
        'আসল “দাম কত?” প্রশ্ন দেখা যায়, আর আপনার পেজ থেকে অটো-রিপ্লাই পেতে পারে।',
      ),
    },
  ]
  return (
    <Section
      id="features"
      eyebrow={content('The problem', 'সমস্যা')}
      title={content('What are bad comments costing your ads?', 'খারাপ কমেন্টে আপনার অ্যাডের কত ক্ষতি হচ্ছে?')}
      intro={content(
        'Every hour a scam or rival link sits under your ad, buyers trust your Page a little less.',
        'আপনার অ্যাডের নিচে স্ক্যাম বা প্রতিযোগীর লিংক যত সময় থাকে, ক্রেতারা আপনার পেজকে তত কম বিশ্বাস করেন।',
      )}
    >
      <ul className="reveal-stagger grid gap-4 md:grid-cols-3">
        {tiles.map(({ icon: Icon, title, body }) => (
          <li key={title}>
            <Card variant="solid" className={cn(FLAT_CARD, 'h-full gap-3 rounded-3xl p-6')}>
              <GlassIcon icon={<Icon />} color={GLASS_PINK} {...GLASS_PROPS} />
              <h3 className="text-lg font-semibold">{title}</h3>
              <p className="text-sm text-pretty text-muted-foreground">{body}</p>
            </Card>
          </li>
        ))}
        <li className="md:col-span-3">
          <RoasCalculator />
        </li>
      </ul>
    </Section>
  )
}

function RoasCalculator() {
  const { content, language } = useLanguage()
  const [spend, setSpend] = useState<number>(AD_SPEND.initial)
  const [lost, setLost] = useState<number>(LOST_PERCENT.initial)
  const spendLabel = content('Monthly ad spend', 'মাসিক অ্যাড খরচ')
  const lostLabel = content('Lost to bad comments', 'খারাপ কমেন্টে হারায়')
  const sales = protectedSales(spend, lost)
  return (
    <Card variant="solid" className={cn(FLAT_CARD, 'gap-6 rounded-3xl p-6 sm:p-8')}>
      <div className="flex flex-col gap-2">
        <p className="text-sm font-medium text-primary">{content('ROAS calculator', 'ROAS ক্যালকুলেটর')}</p>
        <h3 className="text-lg font-semibold">{content('What could clean comments protect each month?', 'পরিষ্কার কমেন্ট প্রতি মাসে কত সেল বাঁচাতে পারে?')}</h3>
      </div>
      <div className="grid items-center gap-6 md:grid-cols-2">
        <div className="flex flex-col gap-8">
          <div className="flex flex-col gap-3">
            <div className="flex items-baseline justify-between gap-3 text-sm font-medium">
              {spendLabel}
              {/* English digits in both languages: NumberFlow only spins 0–9. */}
              <NumberFlow value={spend} locales="en-BD" prefix="৳" className="text-lg font-semibold tabular-nums" data-testid="ad-spend" />
            </div>
            <WakeSlider
              value={spend}
              onChange={setSpend}
              min={AD_SPEND.min}
              max={AD_SPEND.max}
              step={AD_SPEND.step}
              height={48}
              bars={56}
              gap={3}
              fillColor="var(--primary)"
              trackColor="color-mix(in oklch, var(--primary) 15%, transparent)"
              ariaLabel={spendLabel}
              formatValue={(value) => formatTaka(value, language)}
            />
            <div className="flex justify-between text-xs text-muted-foreground tabular-nums">
              <span>{formatTaka(AD_SPEND.min, language)}</span>
              <span>{formatTaka(AD_SPEND.max, language)}</span>
            </div>
          </div>
          <div className="flex flex-col gap-3">
            <div className="flex items-baseline justify-between gap-3 text-sm font-medium">
              {lostLabel}
              <NumberFlow value={lost} suffix="%" className="text-lg font-semibold text-secondary tabular-nums" data-testid="lost-percent" />
            </div>
            <WakeSlider
              value={lost}
              onChange={setLost}
              min={LOST_PERCENT.min}
              max={LOST_PERCENT.max}
              step={LOST_PERCENT.step}
              height={48}
              bars={56}
              gap={3}
              fillColor="var(--secondary)"
              trackColor="color-mix(in oklch, var(--secondary) 15%, transparent)"
              ariaLabel={lostLabel}
              formatValue={(value) => `${formatNumber(value, language)}%`}
            />
            <div className="flex justify-between text-xs text-muted-foreground tabular-nums">
              <span>{formatNumber(LOST_PERCENT.min, language)}%</span>
              <span>{formatNumber(LOST_PERCENT.max, language)}%</span>
            </div>
          </div>
        </div>
        <div className="glass rounded-2xl p-6 sm:p-7">
          <div aria-live="polite">
            <p className="flex items-center gap-2 text-sm text-muted-foreground">
              <ShieldCheck className="size-4 shrink-0 text-primary" aria-hidden />
              {content('Sales you could protect each month', 'প্রতি মাসে যত সেল রক্ষা করতে পারেন')}
            </p>
            <NumberFlow
              value={sales}
              locales="en-BD"
              prefix="৳"
              className="mt-3 block text-5xl font-semibold tracking-tight tabular-nums sm:text-6xl"
              aria-hidden
            />
            {/* The live region announces plain text, not the animated digits. */}
            <span className="sr-only" data-testid="protected-sales">
              {formatTaka(sales, language)}
            </span>
          </div>
          <dl className="mt-6 border-t border-border text-sm">
            <div className="flex items-baseline justify-between gap-4 pt-3">
              <dt className="text-muted-foreground">{content(`Ad sales at ${ROAS_ASSUMED}× ROAS`, `${formatNumber(ROAS_ASSUMED, 'bn')}× ROAS-এ অ্যাড সেল`)}</dt>
              <dd className="font-medium tabular-nums">
                <NumberFlow value={spend * ROAS_ASSUMED} locales="en-BD" prefix="৳" />
              </dd>
            </div>
          </dl>
        </div>
      </div>
      <p className="text-xs text-pretty text-muted-foreground">
        {content(
          `Estimate: a ${ROAS_ASSUMED}× ROAS, with ${lost}% of ad sales lost to scam, poaching and abusive comments.`,
          `আনুমানিক হিসাব: ${formatNumber(ROAS_ASSUMED, 'bn')}× ROAS, যার ${formatNumber(lost, 'bn')}% অ্যাড সেল স্ক্যাম, কাস্টমার টানা ও আপত্তিকর কমেন্টে হারায়।`,
        )}
      </p>
    </Card>
  )
}

function HowItWorks() {
  const { content } = useLanguage()
  const steps = [
    {
      icon: PlugZap,
      title: content('Connect your Page', 'পেজ যুক্ত করুন'),
      body: content(
        'Log in with Facebook through Meta’s official login and pick the Pages and Instagram accounts to protect.',
        'মেটার অফিসিয়াল লগইনে ফেসবুক দিয়ে ঢুকে কোন পেজ ও ইনস্টাগ্রাম অ্যাকাউন্ট সুরক্ষিত রাখবেন বেছে নিন।',
      ),
    },
    {
      icon: SlidersHorizontal,
      title: content('Choose what to hide', 'কী লুকাবে ঠিক করুন'),
      body: content(
        'Scams, rival links and abuse are hidden automatically. Add an auto-reply for buyer questions in English and Bangla.',
        'স্ক্যাম, প্রতিযোগীর লিংক আর গালিগালাজ নিজে থেকেই লুকানো হয়। ক্রেতার প্রশ্নের জন্য বাংলা ও ইংরেজিতে অটো-রিপ্লাই দিন।',
      ),
    },
    {
      icon: ShieldCheck,
      title: content('Buyers see a clean comment section', 'ক্রেতারা দেখেন পরিষ্কার কমেন্ট'),
      body: content(
        'Review anything that was hidden from your dashboard, and unhide it with one click.',
        'লুকানো সব কমেন্ট ড্যাশবোর্ডে দেখুন, এক ক্লিকে ফিরিয়ে আনুন।',
      ),
    },
  ]
  return (
    <Section
      id="how-it-works"
      className={cn(TINT, 'from-primary/10')}
      eyebrow={content('How it works', 'যেভাবে কাজ করে')}
      title={content('How do I set it up?', 'কীভাবে চালু করব?')}
      intro={content('Three steps, no code.', 'তিন ধাপ, কোনো কোড লাগে না।')}
    >
      <ol className="reveal-stagger grid gap-4 md:grid-cols-3">
        {steps.map(({ icon: Icon, title, body }, index) => (
          <li key={title}>
            <Card variant="solid" className={cn(FLAT_CARD, 'h-full gap-3 rounded-3xl p-6')}>
              <div className="flex items-center gap-3">
                <GlassIcon icon={<Icon />} color={GLASS_BLUE} {...GLASS_PROPS} />
                <span className="text-sm font-medium text-muted-foreground">
                  {content(`Step ${index + 1}`, `ধাপ ${formatNumber(index + 1, 'bn')}`)}
                </span>
              </div>
              <h3 className="text-lg font-semibold">{title}</h3>
              <p className="text-sm text-pretty text-muted-foreground">{body}</p>
            </Card>
          </li>
        ))}
      </ol>
      <div className="reveal flex flex-col items-stretch gap-2 text-center sm:items-center">
        <PrimaryCta cta="how-primary" />
      </div>
    </Section>
  )
}

/** S5: ShieldComment against the do-nothing options. No ৳ figure for a moderator until a dated source exists. */
function Comparison() {
  const { language, content } = useLanguage()
  const offer = useOffer()
  const options = [
    {
      name: content('Hide by hand', 'নিজে হাতে লুকানো'),
      cost: content('৳0 in fees', 'কোনো ফি নেই'),
      rows: [
        { ok: true, text: content('You decide every comment', 'প্রতিটা কমেন্ট আপনি নিজে দেখেন') },
        { ok: false, text: content('Scams posted at night stay up until you wake up', 'রাতে আসা স্ক্যাম সকাল পর্যন্ত থেকে যায়') },
      ],
    },
    {
      name: content('Hire a moderator', 'মডারেটর রাখা'),
      cost: content('A monthly salary per shift', 'প্রতি শিফটে মাসিক বেতন'),
      rows: [
        { ok: true, text: content('A person reads the context', 'একজন মানুষ বুঝে দেখেন') },
        { ok: false, text: content('Day and night needs two shifts', 'দিন-রাত সামলাতে দুই শিফট লাগে') },
      ],
    },
    {
      name: content('Meta’s keyword filter', 'মেটার কিওয়ার্ড ফিল্টার'),
      cost: content('Free', 'বিনামূল্যে'),
      rows: [
        { ok: true, text: content('Hides the exact words you list', 'আপনার দেওয়া শব্দ হুবহু থাকলে লুকায়') },
        { ok: false, text: content('Can’t tell a scam from a buyer asking about bKash', 'স্ক্যাম আর বিকাশ নিয়ে প্রশ্ন করা ক্রেতাকে আলাদা করতে পারে না') },
      ],
    },
    {
      name: 'ShieldComment',
      cost:
        offer.minPrice === null
          ? content('Plans in Taka', 'টাকায় প্ল্যান')
          : content(`From ${formatTaka(offer.minPrice, 'en')}/month`, `${formatTaka(offer.minPrice, 'bn')}/মাস থেকে`),
      rows: [
        { ok: true, text: content('Understands Bangla, Banglish and English, day and night', 'দিন-রাত বাংলা, বাংলিশ ও ইংরেজি বোঝে') },
        { ok: true, text: content('Keeps buyers and replies to them. You can unhide anything', 'ক্রেতার প্রশ্ন রাখে, রিপ্লাই দেয়। যেকোনো কমেন্ট ফেরানো যায়') },
      ],
      ours: true,
    },
  ]
  return (
    <Section
      id="compare"
      eyebrow={content('Compare', 'তুলনা')}
      title={content('Why not just hide them yourself?', 'নিজে হাতে লুকালেই তো হয়?')}
      intro={content('Here’s what each option really costs a Bangladeshi shop.', 'একটা বাংলাদেশি দোকানের জন্য কোন উপায়ে আসলে কত খরচ, দেখে নিন।')}
    >
      <ul className="reveal-stagger grid gap-4 md:grid-cols-2 lg:grid-cols-4" data-testid="comparison">
        {options.map((option) => (
          <li key={option.name}>
            <Card variant="solid" className={cn(FLAT_CARD, 'h-full gap-4 rounded-3xl p-6', option.ours && 'glow-wave ring-1 ring-primary/30')}>
              <h3 className="text-lg font-semibold">{option.name}</h3>
              <p className={cn('text-2xl font-semibold tabular-nums', language === 'bn' && 'leading-snug')}>{option.cost}</p>
              <ul className="flex flex-col gap-3 text-sm">
                {option.rows.map((row) => (
                  <li key={row.text} className="flex items-start gap-2">
                    {row.ok ? (
                      <Check className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden />
                    ) : (
                      <X className="mt-0.5 size-4 shrink-0 text-secondary" aria-hidden />
                    )}
                    {row.text}
                  </li>
                ))}
              </ul>
            </Card>
          </li>
        ))}
      </ul>
    </Section>
  )
}

function Pricing() {
  const { content, language } = useLanguage()
  const [interval, setBillingInterval] = useState<SubscriptionInterval>('month')
  const plans = useQuery(landingPlansQueryOptions)
  const data = plans.data
  const hasYearly = data?.items.some((plan) => plan.yearly !== null) ?? false
  const hasTrial = data ? trialPlan(data.items) !== null : false
  const agency = data ? agencyPlan(data.items) : null
  const link = 'font-medium text-primary underline-offset-4 hover:underline'

  return (
    <Section
      id="pricing"
      eyebrow={content('Pricing', 'মূল্য')}
      title={content('How much does it cost?', 'খরচ কত?')}
      intro={content('Pay with bKash, Nagad or card. Every plan reads Bangla, Banglish and English.', 'বিকাশ, নগদ বা কার্ডে পেমেন্ট করুন। প্রতিটি প্ল্যান বাংলা, বাংলিশ ও ইংরেজি বোঝে।')}
    >
      {data && data.items.length > 0 ? (
        <>
          {hasYearly ? (
            <IntervalSwitch interval={interval} onChange={setBillingInterval} savePercent={data.yearlySaveUpToPercent} className="reveal" />
          ) : null}
          {/* The billing page's layout: one glass section, each plan an inner card (rounded-2xl − p-2 = rounded-xl). The
              popular plan glows pink. No card is blue here: the landing doesn't know a visitor's running plan. */}
          <Card variant="solid" className={cn(FLAT_CARD, 'gap-0 rounded-2xl p-2')}>
            <ul className="reveal-stagger grid gap-2.5 md:grid-cols-3">
              {data.items.map((plan) => (
                <PlanCard key={plan.id} plan={plan} interval={interval} language={language} titleAs="h3" showOtherInterval>
                  <PlanAction plan={plan} interval={plan.yearly && interval === 'year' ? 'year' : 'month'} />
                </PlanCard>
              ))}
            </ul>
          </Card>
          <div className="reveal flex flex-col items-center gap-3 text-center text-sm text-muted-foreground">
            {/* Proof within one scroll of the plan buttons. "Trial needs no payment" only while a trial is live. */}
            <p data-testid="pricing-reassurance">
              {hasTrial ? `${content('Trial needs no payment', 'ট্রায়ালে কোনো পেমেন্ট লাগে না')} · ` : null}
              {content('Invoice for every payment', 'প্রতিটি পেমেন্টের ইনভয়েস')} ·{' '}
              <Link to={PUBLIC_PAGES.refund[language]} className={link}>
                {content('Refund policy', 'রিফান্ড নীতি')}
              </Link>{' '}
              · {content('Official Meta login', 'অফিসিয়াল মেটা লগইন')}
            </p>
            {agency ? (
              <p data-testid="agency-line">
                {content(
                  `Running ads for several brands? The ${agency.name} plan covers ${formatNumber(agency.limits.connectedPages, 'en')} Pages and ${formatNumber(agency.limits.teamSeats, 'en')} team seats, with white-label reports.`,
                  `একাধিক ব্র্যান্ডের অ্যাড চালান? ${agency.name} প্ল্যানে ${formatNumber(agency.limits.connectedPages, 'bn')}টি পেজ ও ${formatNumber(agency.limits.teamSeats, 'bn')} জন টিম সদস্য, সাথে হোয়াইট-লেবেল রিপোর্ট।`,
                )}{' '}
                <Link to="/register" search={{ plan: agency.slug, interval: 'month' }} data-cta="agency-link" className={link}>
                  {content(`Choose ${agency.name}`, `${agency.name} বেছে নিন`)}
                </Link>
              </p>
            ) : null}
          </div>
        </>
      ) : (
        // Failed (or empty) plans call: the page still renders, sign-up shows every plan (reading 12).
        <div data-testid="pricing-fallback" className="mx-auto flex max-w-md flex-col items-center gap-4 rounded-3xl border bg-card px-6 py-8 text-center">
          <p className="text-sm text-muted-foreground">
            {content('Create a free account to see every plan and today’s prices.', 'সব প্ল্যান ও আজকের দাম দেখতে ফ্রি অ্যাকাউন্ট খুলুন।')}
          </p>
          <Button size="lg" asChild className={CTA_CLASS}>
            <Link to="/register" data-cta="pricing-fallback">
              {content('See plans', 'প্ল্যান দেখুন')}
            </Link>
          </Button>
        </div>
      )}
    </Section>
  )
}

/** D11: a live trial → `/register` (trial by choice on `/plans`), else "Choose <plan>" → sign-up then checkout. */
function PlanAction({ plan, interval }: { plan: PublicPlan; interval: SubscriptionInterval }) {
  const { content } = useLanguage()
  const variant = planButtonVariant(plan)
  if (plan.trial)
    return (
      <div className="flex flex-col gap-1.5">
        <Button asChild variant={variant} size="lg" className={cn(CTA_CLASS, 'w-full', planButtonShimmer(plan))}>
          <Link to="/register" data-cta={`plan-${plan.slug}`}>
            {content(`Start free ${plan.trial.days}-day trial`, `${formatNumber(plan.trial.days, 'bn')} দিনের ফ্রি ট্রায়াল শুরু করুন`)}
          </Link>
        </Button>
        <p className="text-center text-xs text-muted-foreground">
          {content(
            `${formatNumber(plan.trial.commentLimit, 'en')} comments included. No payment needed.`,
            `${formatNumber(plan.trial.commentLimit, 'bn')}টি কমেন্ট সহ। কোনো পেমেন্ট লাগবে না।`,
          )}
        </p>
      </div>
    )
  return (
    <Button asChild variant={variant} size="lg" className={cn(CTA_CLASS, 'w-full', planButtonShimmer(plan))}>
      <Link to="/register" search={{ plan: plan.slug, interval }} data-cta={`plan-${plan.slug}`}>
        {content(`Choose ${plan.name}`, `${plan.name} বেছে নিন`)}
      </Link>
    </Button>
  )
}

const FAQ_GROUPS: readonly FaqGroup[] = ['connect', 'product', 'billing']

function Faq() {
  const { language, content } = useLanguage()
  const groupLabel: Record<FaqGroup, string> = {
    connect: content('Connecting your Page', 'পেজ যুক্ত করা'),
    product: content('How it works', 'কীভাবে কাজ করে'),
    billing: content('Trial & billing', 'ট্রায়াল ও বিলিং'),
  }
  return (
    <section id="faq" aria-labelledby="faq-title" className="scroll-mt-20 px-4 py-20 sm:px-6 sm:py-32">
      <div className="mx-auto flex w-full max-w-6xl flex-col gap-12 sm:gap-16">
        <header className="grid items-center gap-8 md:grid-cols-[1fr_auto]">
          <div className="reveal-group flex max-w-xl flex-col gap-4">
            <p className="text-sm font-medium text-primary">
              <SplitText text={content('FAQ', 'প্রশ্নোত্তর')} bn={language === 'bn'} />
            </p>
            <h2 id="faq-title" className={titleClass(language === 'bn')}>
              <SplitText text={content('Questions, answered', 'আপনার প্রশ্নের উত্তর')} bn={language === 'bn'} delay={250} />
            </h2>
            <p className="text-lg text-pretty text-muted-foreground">
              <SplitText
                bn={language === 'bn'}
                delay={900}
                text={content(
                  'Wondering how ShieldComment connects, what it hides or how you pay? Here are the answers shop owners ask for most.',
                  'ShieldComment কীভাবে যুক্ত হয়, কী লুকায় বা কীভাবে পেমেন্ট করবেন? দোকান মালিকরা সবচেয়ে বেশি যা জানতে চান, তার উত্তর এখানে।',
                )}
              />
            </p>
          </div>
          <FaqIllustration />
        </header>
        <div className="reveal-stagger flex flex-col">
          {FAQ_GROUPS.map((group) => (
            <div key={group} className="grid gap-2 border-t py-6 first:border-t-0 md:grid-cols-[14rem_1fr] md:gap-10 lg:grid-cols-[18rem_1fr]">
              <h3 className="pt-3 text-lg font-semibold">{groupLabel[group]}</h3>
              {/* hiddenUntilFound keeps closed answers in the SSR HTML: crawlable, and Ctrl+F opens them. */}
              <Accordion.Root hiddenUntilFound className="flex flex-col">
                {LANDING_FAQ.filter((item) => item.group === group).map((item) => (
                  <Accordion.Item key={item.q.en} value={item.q.en} className="border-b last:border-b-0">
                    <Accordion.Header>
                      <Accordion.Trigger className="group flex min-h-11 w-full cursor-pointer items-center justify-between gap-4 rounded-xl py-3 text-left text-base font-medium outline-none hover:text-primary focus-visible:ring-3 focus-visible:ring-ring/50">
                        {content(item.q.en, item.q.bn)}
                        <ChevronDown
                          className="size-5 shrink-0 text-primary transition-transform duration-300 group-data-panel-open:rotate-180"
                          aria-hidden
                        />
                      </Accordion.Trigger>
                    </Accordion.Header>
                    <Accordion.Panel>
                      <p className="max-w-2xl pb-4 text-sm text-pretty text-muted-foreground">{content(item.a.en, item.a.bn)}</p>
                    </Accordion.Panel>
                  </Accordion.Item>
                ))}
              </Accordion.Root>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}

/** Maps a flat shape centred on (0, 0) onto the isometric floor plane at (x, y). */
const iso = (x: number, y: number) => `matrix(0.866 0.5 -0.866 0.5 ${x} ${y})`

const FAQ_TILES = [
  { x: 200, y: 285, w: 160, h: 100, opacity: 0.22, delay: 0 },
  { x: 380, y: 215, w: 100, h: 100, opacity: 0.14, delay: 0.1 },
  { x: 360, y: 320, w: 70, h: 70, opacity: 0.08, delay: 0.2 },
]

/** Rises into place once, the first time the illustration scrolls into view. */
function rise(delay: number): MotionProps {
  return {
    initial: { opacity: 0, y: 28 },
    whileInView: { opacity: 1, y: 0 },
    viewport: { once: true, amount: 0.4 },
    transition: { duration: 0.8, delay, ease: [0.22, 1, 0.36, 1] },
  }
}

function float(distance: number, duration: number): MotionProps {
  return { animate: { y: [0, -distance, 0] }, transition: { duration, repeat: Infinity, ease: 'easeInOut' } }
}

/** Decorative isometric scene: floor tiles, a floating answer card and a "?" disc. Reduced motion keeps only the fades. */
function FaqIllustration() {
  return (
    <MotionConfig reducedMotion="user">
      <svg viewBox="40 40 440 330" aria-hidden className="hidden h-auto w-80 md:block lg:w-[26rem]">
        <defs>
          <linearGradient id="faq-card" x1="0" y1="1" x2="0.4" y2="0">
            <stop offset="0" style={{ stopColor: 'color-mix(in oklch, var(--primary) 35%, var(--muted-foreground))' }} />
            <stop offset="1" style={{ stopColor: 'var(--primary)' }} />
          </linearGradient>
          <linearGradient id="faq-disc" x1="0" y1="1" x2="1" y2="0">
            <stop offset="0" style={{ stopColor: 'var(--primary)' }} />
            <stop offset="1" style={{ stopColor: 'color-mix(in oklch, var(--primary) 55%, white)' }} />
          </linearGradient>
        </defs>
        {FAQ_TILES.map((t) => (
          <motion.g key={t.x} {...rise(t.delay)}>
            <rect transform={iso(t.x, t.y)} x={-t.w / 2} y={-t.h / 2} width={t.w} height={t.h} rx={18} className="fill-muted-foreground" fillOpacity={t.opacity} />
          </motion.g>
        ))}
        <motion.g {...rise(0.25)}>
          <motion.g {...float(4, 4)}>
            <g transform="translate(0 6)">
              <circle transform={iso(360, 290)} r={16} className="fill-secondary" />
              <circle transform={iso(360, 290)} r={16} fill="black" fillOpacity={0.25} />
            </g>
            <circle transform={iso(360, 290)} r={16} className="fill-secondary" />
          </motion.g>
        </motion.g>
        <motion.g {...rise(0.35)}>
          <motion.g {...float(6, 5)}>
            <rect transform={iso(200, 187)} x={-85} y={-60} width={170} height={120} rx={20} className="fill-primary" />
            <rect transform={iso(200, 187)} x={-85} y={-60} width={170} height={120} rx={20} fill="black" fillOpacity={0.3} />
            <g transform={iso(200, 175)}>
              <rect x={-85} y={-60} width={170} height={120} rx={20} fill="url(#faq-card)" stroke="white" strokeOpacity={0.25} />
              <circle cx={-58} cy={-33} r={13} fill="white" fillOpacity={0.9} />
              <rect x={-36} y={-42} width={90} height={9} rx={4.5} fill="white" fillOpacity={0.7} />
              <rect x={-36} y={-27} width={58} height={9} rx={4.5} fill="white" fillOpacity={0.7} />
              {[130, 110, 80].map((width, i) => (
                <rect key={width} x={-65} y={i * 16} width={width} height={8} rx={4} fill="white" fillOpacity={0.35} />
              ))}
            </g>
          </motion.g>
        </motion.g>
        <motion.g {...rise(0.6)}>
          <motion.g {...float(10, 3.2)}>
            <g transform="translate(0 7)">
              <circle transform={iso(335, 88)} r={40} className="fill-primary" />
              <circle transform={iso(335, 88)} r={40} fill="black" fillOpacity={0.3} />
            </g>
            <g transform={iso(335, 88)}>
              <circle r={40} fill="url(#faq-disc)" />
              <text textAnchor="middle" dominantBaseline="central" fontSize={46} fontWeight={700} fill="white">
                ?
              </text>
            </g>
          </motion.g>
        </motion.g>
      </svg>
    </MotionConfig>
  )
}

function FooterCta() {
  const { language, content } = useLanguage()
  return (
    <section aria-labelledby="cta-title" className="px-4 pb-10 sm:px-6">
      {/* One pure black band in both themes (audit B2) over a primary dither horizon. `dark` scopes the dark-theme tokens to
          it, so the CTA is the light primary with dark text: ≥ 3:1 against the band and 4.5:1 for its label. */}
      <div
        data-testid="closing-band"
        className="dark reveal relative isolate mx-auto flex w-full max-w-6xl flex-col items-center gap-6 overflow-hidden rounded-3xl bg-background px-6 pt-16 pb-48 text-center text-foreground ring-1 ring-border sm:pt-24 sm:pb-64"
      >
        <ClosingDither />
        <h2 id="cta-title" className={cn(titleClass(language === 'bn'), 'max-w-3xl')}>
          <SplitText
            text={content('Protect your next ad before the scammers find it', 'স্ক্যামাররা খুঁজে পাওয়ার আগেই পরের অ্যাড সুরক্ষিত করুন')}
            bn={language === 'bn'}
            delay={200}
          />
        </h2>
        <p className="max-w-xl text-lg text-pretty text-muted-foreground">
          <SplitText
            bn={language === 'bn'}
            delay={900}
            text={content(
              'Connect your Page with Meta’s official login. Bangla, Banglish and English from day one.',
              'মেটার অফিসিয়াল লগইনে পেজ যুক্ত করুন। প্রথম দিন থেকেই বাংলা, বাংলিশ ও ইংরেজি।',
            )}
          />
        </p>
        {/* The CTA blurs in as one block once the copy above has mostly landed. */}
        <div style={{ '--i': 14 } as CSSProperties} className="reveal-text flex w-full flex-col items-stretch gap-2 sm:w-auto sm:items-center">
          <PrimaryCta cta="footer-primary" />
        </div>
      </div>
      <footer className="mx-auto mt-8 flex w-full max-w-6xl flex-wrap items-center justify-between gap-3 text-sm text-muted-foreground">
        <span>© ShieldComment BD</span>
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
          <LegalLinks />
          <Link to="/login" className="hover:text-foreground">
            {content('Log in', 'লগ ইন')}
          </Link>
        </div>
      </footer>
    </section>
  )
}

const Dither = lazy(() => import('@/components/ui/dither').then((m) => ({ default: m.Dither })))

/**
 * Dithered primary horizon in the closing band's bottom padding, faded at its top edge so no dot sits behind the copy.
 * WebGL, so its chunk loads only once the band is near.
 */
function ClosingDither() {
  const ref = useRef<HTMLDivElement>(null)
  const [near, setNear] = useState(false)
  useEffect(() => {
    const el = ref.current
    if (!el || typeof IntersectionObserver === 'undefined') return
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry?.isIntersecting) return
        setNear(true)
        observer.disconnect()
      },
      { rootMargin: '600px 0px' },
    )
    observer.observe(el)
    return () => observer.disconnect()
  }, [])
  return (
    <div
      ref={ref}
      aria-hidden
      className="pointer-events-none absolute inset-x-0 bottom-0 -z-10 h-48 mask-t-from-50% sm:h-64"
    >
      {near ? (
        <Suspense fallback={null}>
          <Dither pattern="horizon" colors="var(--primary)" interactive />
        </Suspense>
      ) : null}
    </div>
  )
}

/**
 * < 768px: frosted bottom bar (client.md §2), always there: Log in (secondary, left) and the trial CTA (right). The
 * CTA joins only while no full-strength primary (hero, how it works, closing band) is on screen, so a viewport never
 * holds two filled primaries (audit M2, M-B); until then, and without JS, it is hidden and inert.
 */
function MobileCtaBar() {
  const { content } = useLanguage()
  const offer = useOffer()
  const [shown, setShown] = useState(false)
  useEffect(() => {
    if (typeof IntersectionObserver === 'undefined') return
    const targets = document.querySelectorAll('[data-cta="hero-primary"], [data-cta="how-primary"], [data-cta="footer-primary"]')
    const visible = new Set<Element>()
    const observer = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        if (entry.isIntersecting) visible.add(entry.target)
        else visible.delete(entry.target)
      }
      setShown(visible.size === 0)
    })
    targets.forEach((target) => observer.observe(target))
    return () => observer.disconnect()
  }, [])
  return (
    <div
      data-testid="mobile-bar"
      className="fixed inset-x-0 bottom-0 z-40 flex items-center gap-3 border-t border-border/60 bg-background/80 px-4 pt-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] backdrop-blur-md md:hidden"
    >
      <Button variant="outline" size="lg" asChild className={cn(CTA_CLASS, 'shrink-0')}>
        <Link to="/login" data-cta="sticky-login">
          {content('Log in', 'লগ ইন')}
        </Link>
      </Button>
      <div
        aria-hidden={!shown}
        inert={!shown}
        className={cn(
          'min-w-0 flex-1 motion-safe:transition-[opacity,translate] motion-safe:duration-250 motion-safe:ease-out',
          !shown && 'translate-y-2 opacity-0',
        )}
      >
        <Button size="lg" asChild className={cn(CTA_CLASS, 'w-full')}>
          <Link to="/register" data-cta="sticky-mobile">
            {offer.shortLabel}
          </Link>
        </Button>
      </div>
    </div>
  )
}
