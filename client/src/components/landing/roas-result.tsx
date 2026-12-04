import NumberFlow from '@number-flow/react'
import { useQuery } from '@tanstack/react-query'
import { ShieldCheck } from 'lucide-react'
import { motion } from 'motion/react'
import { useRef, useState, type KeyboardEvent } from 'react'
import { useLanguage } from '@/hooks/use-language'
import { estimatedComments, landingPlansQueryOptions, planCoverage, protectedSales, ROAS_ASSUMED } from '@/lib/landing'
import { formatNumber, formatTaka } from '@/lib/plans'
import { cn } from '@/lib/utils'

/**
 * ROAS calculator result: pick a live plan, and its monthly comment allowance decides how many of the ad's comments
 * get checked, so a smaller plan protects a smaller share of the sales. Without plans (API down) it assumes full cover.
 */
export function RoasResult({ spend, lost }: { spend: number; lost: number }) {
  const { content, language } = useLanguage()
  const plans = useQuery(landingPlansQueryOptions).data?.items ?? []
  const [picked, setPicked] = useState<string | null>(null)
  const radios = useRef<(HTMLButtonElement | null)[]>([])
  const plan = plans.find((p) => p.id === picked) ?? plans.find((p) => p.highlighted) ?? plans[0] ?? null

  const comments = estimatedComments(spend)
  const coverage = plan ? planCoverage(plan.limits.monthlyComments, spend) : 1
  const percent = Math.round(coverage * 100)
  const sales = protectedSales(spend, lost, coverage)
  const price = plan?.monthly.perMonthBdt ?? 0

  // Radio group keyboard: arrows move and select (WAI-ARIA radio pattern).
  const onKeyDown = (event: KeyboardEvent, index: number) => {
    const step = event.key === 'ArrowRight' || event.key === 'ArrowDown' ? 1 : event.key === 'ArrowLeft' || event.key === 'ArrowUp' ? -1 : 0
    if (!step) return
    event.preventDefault()
    const next = (index + step + plans.length) % plans.length
    setPicked(plans[next]!.id)
    radios.current[next]?.focus()
  }

  return (
    <div className="glass relative isolate overflow-hidden rounded-2xl p-6 sm:p-7">
      <div aria-hidden className="pointer-events-none absolute inset-x-0 -top-24 -z-10 h-56 bg-radial from-primary/20 to-transparent to-70%" />
      {plan ? (
        // `isolate` keeps the -z-10 active pill above this track's own fill, not under it.
        <div
          role="radiogroup"
          aria-label={content('Plan', 'প্ল্যান')}
          className="isolate mb-6 grid auto-cols-fr grid-flow-col rounded-full bg-foreground/7 p-1 inset-ring inset-ring-border/70 dark:bg-background/60"
        >
          {plans.map((p, index) => {
            const active = p.id === plan.id
            return (
              <button
                key={p.id}
                ref={(el) => {
                  radios.current[index] = el
                }}
                type="button"
                role="radio"
                aria-checked={active}
                tabIndex={active ? 0 : -1}
                onClick={() => setPicked(p.id)}
                onKeyDown={(event) => onKeyDown(event, index)}
                className={cn(
                  'relative h-9 rounded-full px-3 text-sm font-bold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring',
                  active ? 'text-primary' : 'text-muted-foreground hover:text-foreground',
                )}
              >
                {active ? (
                  <motion.span
                    layoutId="roas-plan-pill"
                    transition={{ type: 'spring', bounce: 0.18, duration: 0.45 }}
                    className="glass absolute inset-0 -z-10 overflow-hidden rounded-full shadow-[0_8px_20px_-8px_color-mix(in_oklch,var(--primary)_60%,transparent)]! not-dark:bg-card/90 dark:bg-(--card-inner)"
                  >
                    {/* The selected-card glow (glow-wave colours: near-white core, primary, deep blue) as stacked inner
                        shadows: they follow the rounded ends, so the glow hugs the bottom edge and climbs the sides. */}
                    <span
                      aria-hidden
                      className="absolute inset-0 rounded-full shadow-[inset_0_-2px_3px_0_var(--glow-core),inset_0_-5px_7px_-1px_var(--glow-core-soft),inset_0_-10px_12px_-3px_var(--glow-near),inset_0_-16px_18px_-6px_var(--glow-mid)]"
                    />
                    <span aria-hidden className="absolute inset-0 rounded-full inset-ring inset-ring-(--glass-edge-top)" />
                  </motion.span>
                ) : null}
                {p.name}
              </button>
            )
          })}
        </div>
      ) : null}

      <div aria-live="polite">
        <p className="flex items-center gap-2 text-sm font-semibold text-muted-foreground">
          <ShieldCheck className="size-4 shrink-0 text-primary" aria-hidden />
          {content('Sales you could protect each month', 'প্রতি মাসে যত সেল রক্ষা করতে পারেন')}
        </p>
        <NumberFlow
          value={sales}
          locales="en-BD"
          prefix="৳"
          className="mt-3 block text-6xl font-extrabold tracking-tighter tabular-nums sm:text-7xl"
          aria-hidden
        />
        {/* The live region announces plain text, not the animated digits. */}
        <span className="sr-only" data-testid="protected-sales">
          {formatTaka(sales, language)}
        </span>
      </div>

      {plan ? (
        <div className="mt-5">
          <div className="flex items-baseline justify-between gap-3 text-xs">
            <span className="font-semibold">
              {content(
                `Checks ${percent}% of ~${formatNumber(comments, 'en')} comments`,
                `~${formatNumber(comments, 'bn')} কমেন্টের ${formatNumber(percent, 'bn')}% যাচাই`,
              )}
            </span>
            <span className="text-muted-foreground tabular-nums">
              {content(
                `${formatNumber(plan.limits.monthlyComments, 'en')}/month`,
                `${formatNumber(plan.limits.monthlyComments, 'bn')}/মাস`,
              )}
            </span>
          </div>
          <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-foreground/10">
            <motion.div
              className={cn('h-full rounded-full', coverage < 1 ? 'bg-secondary' : 'bg-primary')}
              initial={false}
              animate={{ width: `${percent}%` }}
              transition={{ type: 'spring', bounce: 0, duration: 0.6 }}
            />
          </div>
          {coverage < 1 ? (
            <p className="mt-2 text-xs font-medium text-secondary">
              {content('Comments past the limit go unchecked. A bigger plan covers them all.', 'লিমিটের বেশি কমেন্ট যাচাই হয় না। বড় প্ল্যানে সবই কভার হয়।')}
            </p>
          ) : null}
        </div>
      ) : null}

      <dl className="mt-6 flex flex-col gap-2.5 border-t border-border pt-4 text-sm">
        <div className="flex items-baseline justify-between gap-4">
          <dt className="text-muted-foreground">{content(`Ad sales at ${ROAS_ASSUMED}× ROAS`, `${formatNumber(ROAS_ASSUMED, 'bn')}× ROAS-এ অ্যাড সেল`)}</dt>
          <dd className="font-bold tabular-nums">
            <NumberFlow value={spend * ROAS_ASSUMED} locales="en-BD" prefix="৳" />
          </dd>
        </div>
        {plan ? (
          <>
            <div className="flex items-baseline justify-between gap-4">
              <dt className="text-muted-foreground">{content(`${plan.name} plan`, `${plan.name} প্ল্যান`)}</dt>
              <dd className="font-bold tabular-nums">
                <NumberFlow value={price} locales="en-BD" prefix="৳" suffix={content('/mo', '/মাস')} />
              </dd>
            </div>
            <div className="flex items-baseline justify-between gap-4">
              <dt className="font-semibold">{content('You keep after the plan', 'প্ল্যানের খরচ বাদে থাকে')}</dt>
              <dd className="text-lg font-extrabold text-primary tabular-nums">
                <NumberFlow value={Math.max(0, sales - price)} locales="en-BD" prefix="৳" />
              </dd>
            </div>
          </>
        ) : null}
      </dl>
    </div>
  )
}
