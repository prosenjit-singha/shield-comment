import NumberFlow from '@number-flow/react'
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  CornerDownRight,
  EyeOff,
  ListChecks,
  Loader2,
  Lock,
  MessageSquareReply,
  PanelLeft,
  Plus,
  Share,
  ShieldCheck,
  Trash2,
} from 'lucide-react'
import { AnimatePresence, motion, useInView, useReducedMotion } from 'motion/react'
import { useEffect, useRef, useState, type ReactNode } from 'react'

import { useLanguage } from '@/hooks/use-language'
import { cn } from '@/lib/utils'

/**
 * Hero product shot (reference: hoplite.sh "Get days of work done in hours"): rules on the left, a live-looking comment
 * feed in the middle, auto-reply on the right, inside a Safari window. A new comment arrives at the bottom every few
 * seconds, is checked, gets its verdict and, for buyer questions, the Page's auto-reply; the rule and template it used
 * light up at the sides. Pauses off screen and in background tabs; reduced motion shows a still feed.
 */
type Kind = 'scam' | 'poach' | 'spam' | 'abuse' | 'question' | 'safe'
type ReplyKey = 'price' | 'delivery'
type Stage = 'checking' | 'verdict' | 'replied'

/** Sample Page comments; Banglish, so the same in both languages. */
const FEED: { name: string; text: string; kind: Kind; reply?: ReplyKey }[] = [
  { name: 'Rafi Ahmed', text: 'Bkash e 500 tk send koren, iPhone free pathabo!', kind: 'scam' },
  { name: 'Nusrat Jahan', text: 'Apu ei dress ta XL e ache? Dam koto?', kind: 'question', reply: 'price' },
  { name: 'Deal Hub BD', text: 'Same dress 300 taka kom e amader page e paben', kind: 'poach' },
  { name: 'Sadia Islam', text: 'Color ta onek sundor, order korlam', kind: 'safe' },
  { name: 'Earn Fast BD', text: 'Ghore bose income korun, details inbox e', kind: 'spam' },
  { name: 'Tanvir Hasan', text: 'Dhaka te home delivery hobe?', kind: 'question', reply: 'delivery' },
  { name: 'Unknown', text: 'Faltu product, tora sob chor', kind: 'abuse' },
  { name: 'Mim Akter', text: 'Price koto? Cash on delivery ache?', kind: 'question', reply: 'price' },
]
const HIDDEN: readonly Kind[] = ['scam', 'poach', 'spam', 'abuse']
const START = 4 // comments already in the feed on first paint (server render)
const KEEP = 6 // rows kept mounted; older ones sit under the top fade
const EVERY_MS = 2800
const VERDICT_MS = 1100
const REPLY_MS = 1900

const finalStage = (idx: number): Stage => (FEED[idx]?.reply ? 'replied' : 'verdict')
const AVATAR_TONES = ['bg-primary/12 text-primary', 'bg-secondary/12 text-secondary', 'bg-foreground/8 text-foreground']

export function ModerationFlow() {
  const { content } = useLanguage()
  const ref = useRef<HTMLDivElement>(null)
  const inView = useInView(ref, { margin: '0px 0px -10% 0px' })
  const reduce = useReducedMotion()
  const [feed, setFeed] = useState(() => FEED.slice(0, START).map((_, i) => ({ id: i, idx: i, stage: finalStage(i) })))
  const [counts, setCounts] = useState({ hidden: 18, kept: 34, replied: 9 })
  const next = useRef(START)

  useEffect(() => {
    if (reduce || !inView) return
    const timers: number[] = []
    const setStage = (id: number, stage: Stage) => setFeed((items) => items.map((item) => (item.id === id ? { ...item, stage } : item)))
    const tick = () => {
      if (document.hidden) return
      const id = next.current++
      const idx = id % FEED.length
      const comment = FEED[idx]
      if (!comment) return
      setFeed((items) => [...items.slice(-(KEEP - 1)), { id, idx, stage: 'checking' }])
      timers.push(
        window.setTimeout(() => {
          setStage(id, 'verdict')
          setCounts((c) => (HIDDEN.includes(comment.kind) ? { ...c, hidden: c.hidden + 1 } : { ...c, kept: c.kept + 1 }))
        }, VERDICT_MS),
      )
      if (comment.reply)
        timers.push(
          window.setTimeout(() => {
            setStage(id, 'replied')
            setCounts((c) => ({ ...c, replied: c.replied + 1 }))
          }, REPLY_MS),
        )
    }
    const loop = window.setInterval(tick, EVERY_MS)
    return () => {
      window.clearInterval(loop)
      timers.forEach(window.clearTimeout)
      // Paused mid-check: settle the rows so nothing is left spinning.
      setFeed((items) => items.map((item) => ({ ...item, stage: finalStage(item.idx) })))
    }
  }, [reduce, inView])

  const last = feed.at(-1)
  const lastComment = last ? FEED[last.idx] : undefined
  const activeKind = last && last.stage !== 'checking' ? lastComment?.kind : undefined
  const activeReply = last?.stage === 'replied' ? lastComment?.reply : undefined

  const replies: Record<ReplyKey, { title: string; phrases: string[]; text: string }> = {
    price: {
      title: content('Price question', 'দাম জানতে চাওয়া'),
      phrases: ['dam koto', 'price koto', 'price?'],
      text: content('Thanks for asking! We have sent the price to your inbox.', 'জানতে চাওয়ার জন্য ধন্যবাদ! দাম আপনার ইনবক্সে পাঠানো হয়েছে।'),
    },
    delivery: {
      title: content('Delivery question', 'ডেলিভারি জানতে চাওয়া'),
      phrases: ['delivery', 'home delivery'],
      text: content('We deliver all over Bangladesh. Message our Page to order.', 'আমরা সারা বাংলাদেশে ডেলিভারি দিই। অর্ডার করতে পেজে মেসেজ দিন।'),
    },
  }
  const verdicts: Record<Kind, { label: string; hidden: boolean; deleted?: boolean }> = {
    scam: { label: content('Scam · hidden', 'স্ক্যাম · লুকানো'), hidden: true },
    poach: { label: content('Poaching · hidden', 'কাস্টমার টানা · লুকানো'), hidden: true },
    spam: { label: content('Spam · hidden', 'স্প্যাম · লুকানো'), hidden: true },
    abuse: { label: content('Abuse · deleted', 'গালি · ডিলিট'), hidden: true, deleted: true },
    question: { label: content('Buyer question · kept', 'ক্রেতার প্রশ্ন · রাখা'), hidden: false },
    safe: { label: content('Safe · kept', 'নিরাপদ · রাখা'), hidden: false },
  }
  const hide = content('Hide', 'হাইড')
  const rules: { label: string; action: string; kinds: Kind[]; tone: 'hide' | 'show' }[] = [
    { label: content('Scam & fake bKash/Nagad', 'স্ক্যাম ও ভুয়া বিকাশ/নগদ'), action: hide, kinds: ['scam'], tone: 'hide' },
    { label: content('Competitor poaching', 'কাস্টমার টানা'), action: hide, kinds: ['poach'], tone: 'hide' },
    { label: content('Spam & job offers', 'স্প্যাম ও চাকরির অফার'), action: hide, kinds: ['spam'], tone: 'hide' },
    { label: content('Abuse & threats', 'গালি ও হুমকি'), action: content('Delete', 'ডিলিট'), kinds: ['abuse'], tone: 'hide' },
    { label: content('Buyer questions', 'ক্রেতার প্রশ্ন'), action: content('Show', 'দেখান'), kinds: ['question', 'safe'], tone: 'show' },
  ]

  return (
    <figure ref={ref} aria-label={content('Example: how ShieldComment sorts ad comments', 'উদাহরণ: ShieldComment কীভাবে অ্যাডের কমেন্ট বাছাই করে')}>
      <BrowserWindow address="ShieldComment">
        <div className="relative isolate overflow-hidden p-4 sm:p-6 lg:p-10">
          {/* Colour for the glass to frost. */}
          <div aria-hidden className="absolute inset-0 -z-10">
            <div className="absolute -top-1/4 -left-[10%] size-[60%] rounded-full bg-primary/12 blur-3xl" />
            <div className="absolute -right-[10%] -bottom-1/4 size-[60%] rounded-full bg-secondary/10 blur-3xl" />
          </div>
          <div className="flex flex-col items-stretch lg:grid lg:grid-cols-[minmax(0,1fr)_3rem_minmax(0,1.3fr)_3rem_minmax(0,1fr)] lg:items-center">
            {/* Rules */}
            <Panel icon={<ListChecks />} title={content('Moderation rules', 'মডারেশন নিয়ম')} aside={<Pill>{content('Auto', 'অটো')}</Pill>}>
              <ul className="flex flex-col gap-1">
                {rules.map((rule) => {
                  const on = activeKind !== undefined && rule.kinds.includes(activeKind)
                  return (
                    <li
                      key={rule.label}
                      className={cn(
                        'flex items-center justify-between gap-3 rounded-lg px-2.5 py-2 transition-colors duration-500',
                        on && (rule.tone === 'hide' ? 'bg-secondary/10' : 'bg-primary/10'),
                      )}
                    >
                      <span className="min-w-0 truncate">{rule.label}</span>
                      <span
                        className={cn(
                          'shrink-0 rounded-full px-2 py-0.5 text-xs font-medium',
                          rule.tone === 'hide' ? 'bg-secondary/10 text-secondary' : 'bg-primary/10 text-primary',
                        )}
                      >
                        {rule.action}
                      </span>
                    </li>
                  )
                })}
              </ul>
              <div className="mt-2 flex items-center justify-between gap-3 border-t border-border/70 px-2.5 pt-3">
                <span>{content('Block links', 'লিংক ব্লক')}</span>
                <FakeSwitch />
              </div>
            </Panel>

            <Wire />

            {/* Feed */}
            <div className="glass rounded-2xl p-4 shadow-[0_24px_60px_-28px_var(--glass-shade)] sm:p-5">
              <div className="flex items-center gap-3">
                <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-primary text-primary-foreground">
                  <ShieldCheck className="size-5" aria-hidden />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-sm leading-snug font-semibold text-balance">{content('Summer sale ad · comments', 'সামার সেল অ্যাড · কমেন্ট')}</p>
                  <p className="truncate text-xs text-muted-foreground">{content('Checked by AI as they arrive', 'আসার সাথে সাথে AI যাচাই করে')}</p>
                </div>
                <Pill>{content('Example', 'উদাহরণ')}</Pill>
              </div>
              <ul className="mt-4 flex h-[21rem] flex-col justify-end gap-2 overflow-hidden [mask-image:linear-gradient(to_bottom,transparent,black_22%)] sm:h-[23rem]">
                <AnimatePresence initial={false}>
                  {feed.map((item) => {
                    const comment = FEED[item.idx]
                    if (!comment) return null
                    const verdict = verdicts[comment.kind]
                    const reply = comment.reply ? replies[comment.reply] : undefined
                    const checked = item.stage !== 'checking'
                    return (
                      <motion.li
                        key={item.id}
                        layout="position"
                        initial={{ opacity: 0, y: 18, filter: 'blur(6px)' }}
                        animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
                        exit={{ opacity: 0, transition: { duration: 0.3 } }}
                        transition={{ type: 'spring', stiffness: 260, damping: 30, mass: 0.9 }}
                        className="shrink-0 rounded-xl bg-card-inner p-3 shadow-xs ring-1 ring-border/60"
                      >
                        <div className="flex gap-2.5">
                          <span
                            aria-hidden
                            className={cn('flex size-8 shrink-0 items-center justify-center rounded-full text-xs font-semibold', AVATAR_TONES[item.idx % AVATAR_TONES.length])}
                          >
                            {comment.name.charAt(0)}
                          </span>
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center justify-between gap-2">
                              <span className="truncate text-[13px] font-medium">{comment.name}</span>
                              <AnimatePresence mode="wait" initial={false}>
                                <motion.span
                                  key={checked ? 'verdict' : 'checking'}
                                  initial={{ opacity: 0, scale: 0.94, filter: 'blur(4px)' }}
                                  animate={{ opacity: 1, scale: 1, filter: 'blur(0px)' }}
                                  exit={{ opacity: 0, scale: 0.94, filter: 'blur(4px)' }}
                                  transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
                                  className={cn(
                                    'inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium whitespace-nowrap',
                                    !checked && 'bg-foreground/6 text-muted-foreground',
                                    checked && (verdict.hidden ? 'bg-secondary/10 text-secondary' : 'bg-primary/10 text-primary'),
                                  )}
                                >
                                  {!checked ? (
                                    <Loader2 className="size-3 motion-safe:animate-spin" aria-hidden />
                                  ) : verdict.deleted ? (
                                    <Trash2 className="size-3" aria-hidden />
                                  ) : verdict.hidden ? (
                                    <EyeOff className="size-3" aria-hidden />
                                  ) : (
                                    <Check className="size-3" aria-hidden />
                                  )}
                                  {checked ? verdict.label : content('Checking…', 'যাচাই হচ্ছে…')}
                                </motion.span>
                              </AnimatePresence>
                            </div>
                            <p
                              className={cn(
                                'mt-0.5 text-sm text-pretty decoration-secondary/50 transition-[color,text-decoration-color] duration-500',
                                checked && verdict.hidden ? 'text-muted-foreground line-through' : 'decoration-transparent',
                              )}
                            >
                              {comment.text}
                            </p>
                            <AnimatePresence initial={false}>
                              {reply && item.stage === 'replied' ? (
                                <motion.div
                                  initial={{ opacity: 0, y: 6, filter: 'blur(4px)' }}
                                  animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
                                  transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
                                  className="mt-2"
                                >
                                  <p className="flex items-center gap-1 text-[11px] text-muted-foreground">
                                    <CornerDownRight className="size-3" aria-hidden />
                                    {content('Auto-reply from your Page', 'আপনার পেজের অটো-রিপ্লাই')}
                                  </p>
                                  <p className="mt-1 rounded-2xl rounded-tl-md bg-primary px-3 py-2 text-[13px] text-pretty text-primary-foreground">{reply.text}</p>
                                </motion.div>
                              ) : null}
                            </AnimatePresence>
                          </div>
                        </div>
                      </motion.li>
                    )
                  })}
                </AnimatePresence>
              </ul>
              <dl className="mt-4 grid grid-cols-3 gap-2 border-t border-border/70 pt-4 text-xs">
                {(
                  [
                    [content('Hidden', 'লুকানো'), counts.hidden, 'text-secondary'],
                    [content('Kept', 'রাখা'), counts.kept, 'text-foreground'],
                    [content('Replied', 'উত্তর দেওয়া'), counts.replied, 'text-primary'],
                  ] as const
                ).map(([label, value, tone]) => (
                  <div key={label} className="flex flex-col gap-0.5">
                    <dt className="text-muted-foreground">{label}</dt>
                    <dd className={cn('text-lg font-semibold tabular-nums', tone)}>
                      <NumberFlow value={value} />
                    </dd>
                  </div>
                ))}
              </dl>
            </div>

            <Wire />

            {/* Auto-reply */}
            <Panel icon={<MessageSquareReply />} title={content('Auto-reply', 'অটো-রিপ্লাই')} aside={<FakeSwitch />}>
              <ul className="flex flex-col gap-2">
                {(Object.keys(replies) as ReplyKey[]).map((key) => {
                  const template = replies[key]
                  return (
                    <li
                      key={key}
                      className={cn(
                        'rounded-xl p-3 ring-1 ring-border/60 transition-[background-color,box-shadow] duration-500',
                        activeReply === key ? 'bg-primary/10 ring-primary/30' : 'bg-card-inner/70',
                      )}
                    >
                      <p className="font-medium">{template.title}</p>
                      <div className="mt-2 flex flex-wrap gap-1">
                        {template.phrases.map((phrase) => (
                          <span key={phrase} className="rounded-full bg-foreground/6 px-2 py-0.5 text-[11px] text-muted-foreground">
                            {phrase}
                          </span>
                        ))}
                      </div>
                      <p className="mt-2 rounded-2xl rounded-tl-md bg-primary/10 px-3 py-2 text-[13px] text-pretty text-foreground">{template.text}</p>
                    </li>
                  )
                })}
              </ul>
            </Panel>
          </div>
        </div>
      </BrowserWindow>
    </figure>
  )
}

/** Safari-style window chrome: traffic lights, centred address field, toolbar icons (desktop only). */
function BrowserWindow({ address, children }: { address: string; children: ReactNode }) {
  const icon = 'size-4 text-muted-foreground'
  return (
    <div className="overflow-hidden rounded-2xl bg-background/80 shadow-[0_40px_100px_-40px_var(--glass-shade)] ring-1 ring-border backdrop-blur-sm sm:rounded-[1.25rem]">
      <div aria-hidden className="flex h-11 items-center gap-4 border-b border-border/70 bg-muted/60 px-4">
        <div className="flex gap-2">
          <span className="size-3 rounded-full bg-[#ff5f57]" />
          <span className="size-3 rounded-full bg-[#febc2e]" />
          <span className="size-3 rounded-full bg-[#28c840]" />
        </div>
        <div className="hidden items-center gap-3 sm:flex">
          <PanelLeft className={icon} />
          <ChevronLeft className={icon} />
          <ChevronRight className={cn(icon, 'opacity-50')} />
        </div>
        <div className="mx-auto flex h-7 w-full max-w-sm min-w-0 items-center justify-center gap-1.5 rounded-lg bg-background/80 px-3 text-xs text-muted-foreground ring-1 ring-border/60">
          <Lock className="size-3 shrink-0" />
          <span className="truncate">{address}</span>
        </div>
        <div className="hidden items-center gap-3 sm:flex">
          <Share className={icon} />
          <Plus className={icon} />
          <Copy className={icon} />
        </div>
      </div>
      {children}
    </div>
  )
}

function Panel({ icon, title, aside, children }: { icon: ReactNode; title: string; aside?: ReactNode; children: ReactNode }) {
  return (
    <div className="glass rounded-2xl p-4 text-sm sm:p-5">
      <div className="mb-3 flex items-center gap-2.5">
        <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-foreground/6 text-foreground [&_svg]:size-4" aria-hidden>
          {icon}
        </span>
        <p className="min-w-0 flex-1 truncate font-semibold">{title}</p>
        {aside}
      </div>
      {children}
    </div>
  )
}

function Pill({ children }: { children: ReactNode }) {
  return <span className="shrink-0 rounded-full bg-foreground/6 px-2 py-0.5 text-[11px] font-medium text-muted-foreground">{children}</span>
}

/** Visual only: the mockup's switches are pictures of settings, not controls. */
function FakeSwitch() {
  return (
    <span aria-hidden className="relative inline-flex h-5 w-9 shrink-0 rounded-full bg-primary">
      <span className="absolute top-0.5 right-0.5 size-4 rounded-full bg-white shadow-sm" />
    </span>
  )
}

/** Connector with a travelling dot: vertical between stacked cards, horizontal between the desktop columns. */
function Wire() {
  return (
    <div aria-hidden className="relative mx-auto h-12 w-px bg-border lg:h-px lg:w-full">
      <span className="absolute top-0 left-1/2 size-1.5 -translate-x-1/2 rounded-full bg-primary opacity-0 motion-safe:animate-[wire-y_2.8s_ease-in-out_infinite] lg:top-1/2 lg:left-0 lg:translate-x-0 lg:-translate-y-1/2 lg:motion-safe:animate-[wire-x_2.8s_ease-in-out_infinite]" />
    </div>
  )
}
