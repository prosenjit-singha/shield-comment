import { Check, CornerDownRight, EyeOff, Moon, ShieldCheck, X } from 'lucide-react'
import { AnimatePresence, motion, useInView, useReducedMotion } from 'motion/react'
import { useEffect, useRef, useState, type ReactNode } from 'react'

import { Card } from '@/components/ui/card'
import { useLanguage } from '@/hooks/use-language'
import { formatTaka } from '@/lib/plans'
import { cn } from '@/lib/utils'

/**
 * S5 Compare as a bento (reference: a "Why companies choose X" grid). The three do-it-another-way options sit in a row,
 * ShieldComment takes the full-width card under them. Each card opens with a small live picture of its story; the
 * pictures are decorative (`aria-hidden`), the facts are in the text below. CSS loops (globals.css `.cmp-*`) pause
 * while the grid is off screen (`data-loop`), and reduced motion shows them still.
 * No ৳ figure for a moderator until a dated source exists.
 */
type Option = { name: string; cost: string; rows: { ok: boolean; text: string }[]; art: ReactNode; ours?: boolean }

export function ComparisonBento({ minPrice }: { minPrice: number | null }) {
  const { content, language } = useLanguage()
  const ref = useRef<HTMLUListElement>(null)
  const inView = useInView(ref, { margin: '0px 0px -10% 0px' })
  const options: Option[] = [
    {
      name: content('Hide by hand', 'নিজে হাতে লুকানো'),
      cost: content('৳0 in fees', 'কোনো ফি নেই'),
      rows: [
        { ok: true, text: content('You decide every comment', 'প্রতিটা কমেন্ট আপনি নিজে দেখেন') },
        { ok: false, text: content('Scams posted at night stay up until you wake up', 'রাতে আসা স্ক্যাম সকাল পর্যন্ত থেকে যায়') },
      ],
      art: <NightQueue />,
    },
    {
      name: content('Hire a moderator', 'মডারেটর রাখা'),
      cost: content('A monthly salary per shift', 'প্রতি শিফটে মাসিক বেতন'),
      rows: [
        { ok: true, text: content('A person reads the context', 'একজন মানুষ বুঝে দেখেন') },
        { ok: false, text: content('Day and night needs two shifts', 'দিন-রাত সামলাতে দুই শিফট লাগে') },
      ],
      art: <ShiftRota />,
    },
    {
      name: content('Meta’s keyword filter', 'মেটার কিওয়ার্ড ফিল্টার'),
      cost: content('Free', 'বিনামূল্যে'),
      rows: [
        { ok: true, text: content('Hides the exact words you list', 'আপনার দেওয়া শব্দ হুবহু থাকলে লুকায়') },
        { ok: false, text: content('Can’t tell a scam from a buyer asking about bKash', 'স্ক্যাম আর বিকাশ নিয়ে প্রশ্ন করা ক্রেতাকে আলাদা করতে পারে না') },
      ],
      art: <KeywordFilter />,
    },
    {
      name: 'ShieldComment',
      cost:
        minPrice === null
          ? content('Plans in Taka', 'টাকায় প্ল্যান')
          : content(`From ${formatTaka(minPrice, 'en')}/month`, `${formatTaka(minPrice, 'bn')}/মাস থেকে`),
      rows: [
        { ok: true, text: content('Understands Bangla, Banglish and English, day and night', 'দিন-রাত বাংলা, বাংলিশ ও ইংরেজি বোঝে') },
        { ok: true, text: content('Keeps buyers and replies to them. You can unhide anything', 'ক্রেতার প্রশ্ন রাখে, রিপ্লাই দেয়। যেকোনো কমেন্ট ফেরানো যায়') },
      ],
      art: <LiveFeed live={inView} />,
      ours: true,
    },
  ]

  return (
    <ul ref={ref} data-testid="comparison" data-loop={inView ? 'play' : 'paused'} className="reveal-stagger grid gap-4 md:grid-cols-2 lg:grid-cols-3">
      {options.map((option) => (
        <li key={option.name} className={cn('min-w-0', option.ours && 'lg:col-span-3')}>
          <Card
            variant="glass"
            className={cn('h-full gap-0 rounded-3xl p-0', option.ours && 'glow-wave ring-1 ring-primary/30 lg:flex-row-reverse')}
          >
            <div
              aria-hidden
              className={cn(
                'relative h-60 shrink-0 overflow-hidden bg-radial-[at_50%_40%] to-transparent to-70% p-5 sm:p-6',
                option.ours ? 'from-primary/20 lg:h-auto lg:min-h-80 lg:flex-1 lg:p-8' : 'from-foreground/8',
              )}
            >
              {option.art}
            </div>
            <div className={cn('flex flex-col gap-3 px-6 pb-7 sm:px-7', option.ours && 'lg:w-[26rem] lg:shrink-0 lg:justify-center lg:py-10 lg:pl-10')}>
              <h3 className={cn('text-2xl font-medium', language === 'bn' ? 'leading-snug' : 'tracking-tight')}>{option.name}</h3>
              <p className={cn('text-lg font-semibold tabular-nums', option.ours && 'text-primary', language === 'bn' && 'leading-snug')}>
                {option.cost}
              </p>
              <ul className="flex flex-col gap-2.5 text-sm text-muted-foreground">
                {option.rows.map((row) => (
                  <li key={row.text} className="flex items-start gap-2 text-pretty">
                    {row.ok ? (
                      <Check className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden />
                    ) : (
                      <X className="mt-0.5 size-4 shrink-0 text-secondary" aria-hidden />
                    )}
                    {row.text}
                  </li>
                ))}
              </ul>
            </div>
          </Card>
        </li>
      ))}
    </ul>
  )
}

const AVATAR_TONES = ['bg-primary/12 text-primary', 'bg-secondary/12 text-secondary', 'bg-foreground/8 text-foreground']
const ROW = 'flex items-center gap-2.5 rounded-xl bg-card-inner px-3 py-2 shadow-xs ring-1 ring-border/60'
const BADGE = 'inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium whitespace-nowrap'

function Avatar({ name, tone }: { name: string; tone: number }) {
  return (
    <span className={cn('flex size-7 shrink-0 items-center justify-center rounded-full text-[11px] font-semibold', AVATAR_TONES[tone % AVATAR_TONES.length])}>
      {name}
    </span>
  )
}

/** By hand: 3 AM, you're asleep, and scam comments keep piling up, still visible. */
function NightQueue() {
  const { content } = useLanguage()
  const comments = [
    content('Bkash e 500 tk din, iPhone free!', 'বিকাশে ৫০০ টাকা দিন, আইফোন ফ্রি!'),
    content('Nagad e cashback offer, inbox koren', 'নগদে ক্যাশব্যাক অফার, ইনবক্স করুন'),
    content('Same dress 300 tk kom e amader page e', 'একই ড্রেস ৩০০ টাকা কমে আমাদের পেজে'),
    content('Lottery jitechen! Link e click korun', 'লটারি জিতেছেন! লিংকে ক্লিক করুন'),
  ]
  return (
    <div className="flex h-full flex-col gap-3">
      <div className="flex items-center justify-between gap-2 text-xs">
        <span className="inline-flex items-center gap-1.5 font-semibold tabular-nums">
          <Moon className="size-3.5 text-primary" />
          {content('3:12 AM', 'রাত ৩:১২')}
        </span>
        <span className="bg-foreground/6 inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-muted-foreground">
          <span className="size-1.5 rounded-full bg-muted-foreground/60" />
          {content('You’re asleep', 'আপনি ঘুমিয়ে')}
        </span>
      </div>
      <div className="relative min-h-0 flex-1 overflow-hidden mask-y-from-80% mask-y-to-100%">
        {/* Two copies, so translating by -50% loops without a seam (rows use padding, not gap). */}
        <ul className="cmp-queue flex flex-col">
          {[0, 1].map((copy) =>
            comments.map((text, i) => (
              <li key={`${copy}-${i}`} className="pb-2">
                <div className={ROW}>
                  <Avatar name={String.fromCharCode(65 + i * 5)} tone={i} />
                  <span className="min-w-0 flex-1 truncate text-[13px]">{text}</span>
                  <span className={cn(BADGE, 'bg-secondary/10 text-secondary')}>{content('Still up', 'এখনো আছে')}</span>
                </div>
              </li>
            )),
          )}
        </ul>
      </div>
    </div>
  )
}

/** Moderator: a day shift and a night shift on a 24-hour rota, so two salaries; a "now" line walks the day. */
function ShiftRota() {
  const { content } = useLanguage()
  const hours = [content('6 AM', 'সকাল ৬'), content('12 PM', 'দুপুর ১২'), content('6 PM', 'সন্ধ্যা ৬'), content('12 AM', 'রাত ১২')]
  const chip = 'absolute flex h-7 items-center truncate rounded-full border-l-[3px] px-2.5 text-[11px] font-medium'
  return (
    <div className="flex h-full flex-col gap-3">
      <div className="flex items-center gap-2.5">
        <div className="flex -space-x-2">
          {['R', 'S', '+'].map((name, i) => (
            <span key={name} className="rounded-full ring-2 ring-background">
              <Avatar name={name} tone={i} />
            </span>
          ))}
        </div>
        <span className="text-xs font-medium text-muted-foreground">{content('2 shifts · 2 salaries', '২ শিফট · ২টা বেতন')}</span>
      </div>
      <div className="relative min-h-0 flex-1 overflow-hidden rounded-2xl bg-card-inner shadow-xs ring-1 ring-border/60">
        {/* Hour grid */}
        <div className="absolute inset-0 grid grid-cols-4">
          {hours.map((hour) => (
            <div key={hour} className="border-l border-dashed border-border first:border-l-0">
              <span className="block px-2 pt-2 text-[10px] whitespace-nowrap text-muted-foreground">{hour}</span>
            </div>
          ))}
        </div>
        {/* Shifts, staggered like a Gantt chart */}
        <div className="absolute inset-x-2 top-9 bottom-2">
          <span className={cn(chip, 'top-0 left-0 w-[48%] border-primary bg-primary/12 text-primary')}>{content('Day shift', 'দিনের শিফট')}</span>
          <span className={cn(chip, 'top-9 left-[24%] w-[16%] border-muted-foreground/50 bg-foreground/6 text-muted-foreground')}>
            {content('Break', 'বিরতি')}
          </span>
          <span className={cn(chip, 'top-[4.5rem] left-[50%] w-[50%] border-secondary bg-secondary/12 text-secondary')}>
            {content('Night shift', 'রাতের শিফট')}
          </span>
          <span className={cn(BADGE, 'absolute top-[2.4rem] right-0 bg-secondary text-secondary-foreground shadow-sm')}>
            {content('+1 salary', '+১ বেতন')}
          </span>
        </div>
        {/* Now line: still at 4 PM with reduced motion, walks the day otherwise */}
        <div className="cmp-now pointer-events-none absolute inset-0 translate-x-[62%]">
          <span className="absolute top-7 bottom-0 left-0 w-px bg-primary" />
          <span className="absolute top-6 -left-[3px] size-[7px] rounded-full bg-primary shadow-[0_0_10px_var(--color-primary)]" />
        </div>
      </div>
    </div>
  )
}

/** Meta's filter: matches the word, not the meaning. The scam spelt "B.k.a.s.h" gets through; the buyer is hidden. */
function KeywordFilter() {
  const { content } = useLanguage()
  const words = [content('bkash', 'বিকাশ'), content('free', 'ফ্রি'), content('offer', 'অফার')]
  return (
    <div className="flex h-full flex-col gap-3">
      <div className="flex flex-wrap items-center gap-1.5 text-xs">
        <span className="mr-0.5 font-semibold">{content('Hidden words', 'লুকানো শব্দ')}</span>
        {words.map((word) => (
          <span key={word} className="rounded-full bg-foreground/6 px-2 py-0.5 font-mono text-[11px] text-muted-foreground">
            {word}
          </span>
        ))}
      </div>
      <div className="relative flex min-h-0 flex-1 flex-col justify-center gap-2">
        <div className={ROW}>
          <Avatar name="L" tone={1} />
          <span className="min-w-0 flex-1 truncate text-[13px]">{content('B.k.a.s.h e 500 tk din, gift pabe', 'বি.কা.শ-এ ৫০০ টাকা দিন, গিফট পাবেন')}</span>
          <span className={cn(BADGE, 'bg-secondary/10 text-secondary')}>
            <X className="size-3" />
            {content('Missed', 'ধরেনি')}
          </span>
        </div>
        <div className={ROW}>
          <Avatar name="N" tone={0} />
          <span className="min-w-0 flex-1 truncate text-[13px] text-muted-foreground line-through decoration-secondary/50">
            <mark className="rounded bg-secondary/15 px-0.5 text-inherit">{content('bKash', 'বিকাশে')}</mark>
            {content(' e payment kora jabe?', ' পেমেন্ট করা যাবে?')}
          </span>
          <span className={cn(BADGE, 'bg-secondary/10 text-secondary')}>
            <EyeOff className="size-3" />
            {content('Buyer hidden', 'ক্রেতা লুকানো')}
          </span>
        </div>
        {/* Scanner sweeping the comments: still in the middle with reduced motion */}
        <div className="cmp-scan pointer-events-none absolute inset-x-0 -top-2 -bottom-2 -translate-y-1/2">
          <span className="absolute inset-x-0 bottom-0 h-12 bg-linear-to-b from-transparent to-primary/10 mask-x-from-60%" />
          <span className="absolute inset-x-0 bottom-0 h-px bg-primary/60 mask-x-from-50%" />
        </div>
      </div>
    </div>
  )
}

type Verdict = 'hidden' | 'kept' | 'replied'
/** Sample ad comments for the live feed, Banglish in English and Bangla script in Bangla. */
const FEED: { name: string; en: string; bn: string; verdict: Verdict }[] = [
  { name: 'R', en: 'Bkash e 500 tk pathan, gift pabe', bn: 'বিকাশে ৫০০ টাকা পাঠান, গিফট পাবেন', verdict: 'hidden' },
  { name: 'N', en: 'Apu XL size ache? Dam koto?', bn: 'আপু XL সাইজ আছে? দাম কত?', verdict: 'replied' },
  { name: 'S', en: 'Color ta onek sundor, order korlam', bn: 'রংটা অনেক সুন্দর, অর্ডার করলাম', verdict: 'kept' },
  { name: 'D', en: 'Amader page e 300 tk kom e paben', bn: 'আমাদের পেজে ৩০০ টাকা কমে পাবেন', verdict: 'hidden' },
  { name: 'T', en: 'bKash e payment kora jabe?', bn: 'বিকাশে পেমেন্ট করা যাবে?', verdict: 'replied' },
  { name: 'U', en: 'Faltu product, sob chor', bn: 'ফালতু প্রোডাক্ট, সব চোর', verdict: 'hidden' },
]
const SHOWN = 3
const EVERY_MS = 3000
const CHECK_MS = 900

/** ShieldComment: comments arrive at the top, are checked, then hidden, kept or replied to. Pauses off screen. */
function LiveFeed({ live }: { live: boolean }) {
  const { content, language } = useLanguage()
  const reduce = useReducedMotion()
  const [start, setStart] = useState(0)
  const [checking, setChecking] = useState(false)

  useEffect(() => {
    if (!live || reduce) return
    let timer = 0
    const loop = window.setInterval(() => {
      if (document.hidden) return
      setStart((s) => (s - 1 + FEED.length) % FEED.length)
      setChecking(true)
      timer = window.setTimeout(() => setChecking(false), CHECK_MS)
    }, EVERY_MS)
    return () => {
      window.clearInterval(loop)
      window.clearTimeout(timer)
      setChecking(false)
    }
  }, [live, reduce])

  const verdicts: Record<Verdict, { label: string; icon: ReactNode; tone: string }> = {
    hidden: { label: content('Hidden', 'লুকানো'), icon: <EyeOff className="size-3" />, tone: 'bg-secondary/10 text-secondary' },
    kept: { label: content('Kept', 'রাখা'), icon: <Check className="size-3" />, tone: 'bg-primary/10 text-primary' },
    replied: { label: content('Replied', 'রিপ্লাই দেওয়া'), icon: <CornerDownRight className="size-3" />, tone: 'bg-primary text-primary-foreground' },
  }
  const ages = [content('now', 'এইমাত্র'), content('1m', '১ মি.'), content('3m', '৩ মি.')]
  const rows = Array.from({ length: SHOWN }, (_, i) => (start + i) % FEED.length)

  return (
    <div className="mx-auto flex h-full max-w-xl flex-col gap-3">
      <div className="flex items-center gap-2.5">
        <span className="flex size-8 shrink-0 items-center justify-center rounded-xl bg-primary text-primary-foreground shadow-[0_0_24px_-4px_var(--color-primary)]">
          <ShieldCheck className="size-4" />
        </span>
        <span className="min-w-0 flex-1 truncate text-xs font-semibold">{content('Your ad comments', 'আপনার অ্যাডের কমেন্ট')}</span>
        <span className="hidden gap-1 lg:flex">
          {[content('Bangla', 'বাংলা'), content('Banglish', 'বাংলিশ'), content('English', 'ইংরেজি')].map((lang) => (
            <span key={lang} className="bg-foreground/6 rounded-full px-2 py-0.5 text-[11px] text-muted-foreground">
              {lang}
            </span>
          ))}
        </span>
        <span className={cn(BADGE, 'bg-primary/10 text-primary')}>
          <span className="cmp-pulse size-1.5 rounded-full bg-primary" />
          {content('Live', 'লাইভ')}
        </span>
      </div>
      <ul className="flex flex-col gap-2">
        <AnimatePresence initial={false} mode="popLayout">
          {rows.map((idx, position) => {
            const comment = FEED[idx]
            if (!comment) return null
            const pending = position === 0 && checking
            const verdict = verdicts[comment.verdict]
            return (
              <motion.li
                key={idx}
                layout="position"
                initial={{ opacity: 0, y: -14, filter: 'blur(6px)' }}
                animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
                exit={{ opacity: 0, transition: { duration: 0.25 } }}
                transition={{ type: 'spring', stiffness: 260, damping: 30 }}
                className={ROW}
              >
                <Avatar name={comment.name} tone={idx} />
                <span
                  className={cn(
                    'min-w-0 flex-1 truncate text-[13px] decoration-secondary/50 transition-colors duration-300',
                    !pending && comment.verdict === 'hidden' && 'text-muted-foreground line-through',
                  )}
                >
                  {language === 'bn' ? comment.bn : comment.en}
                </span>
                <span className="hidden text-[11px] text-muted-foreground tabular-nums sm:inline">{ages[position]}</span>
                <AnimatePresence mode="wait" initial={false}>
                  <motion.span
                    key={pending ? 'checking' : 'verdict'}
                    initial={{ opacity: 0, scale: 0.92 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.92 }}
                    transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
                    className={cn(BADGE, pending ? 'bg-foreground/6 text-muted-foreground' : verdict.tone)}
                  >
                    {pending ? (
                      <>
                        <span className="cmp-pulse size-1.5 rounded-full bg-muted-foreground" />
                        {content('Checking', 'যাচাই হচ্ছে')}
                      </>
                    ) : (
                      <>
                        {verdict.icon}
                        {verdict.label}
                      </>
                    )}
                  </motion.span>
                </AnimatePresence>
              </motion.li>
            )
          })}
        </AnimatePresence>
      </ul>
    </div>
  )
}
