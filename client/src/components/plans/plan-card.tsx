import { Check, Minus } from 'lucide-react'
import { useId, type ReactNode } from 'react'
import { Badge } from '@/components/ui/badge'
import { Card } from '@/components/ui/card'
import { useLanguage } from '@/hooks/use-language'
import type { SubscriptionInterval } from '@/lib/billing-summary'
import type { Language } from '@/lib/language'
import { featureLabel, formatNumber, formatTaka, limitLabel, PLAN_FEATURE_KEYS, PLAN_LIMIT_KEYS, type PublicPlan } from '@/lib/plans'
import { cn } from '@/lib/utils'

/** Monthly / Yearly switch with "Save up to N%" (PR-D14; hidden at 0). */
export function IntervalSwitch({
  interval,
  onChange,
  savePercent,
  className,
  variant,
}: {
  interval: SubscriptionInterval
  onChange: (interval: SubscriptionInterval) => void
  savePercent: number
  className?: string
  /** `rail` (logged-in `/plans`, glass system): one segmented switch, the chosen side a raised pill. */
  variant?: 'rail'
}) {
  const { content } = useLanguage()
  const switchId = useId()
  if (variant === 'rail')
    return (
      <div className={cn('flex flex-wrap items-center justify-center gap-3 text-sm font-medium', className)}>
        {/* Still one switch ("Bill yearly"): a tap anywhere on the rail flips it. */}
        <button
          type="button"
          role="switch"
          aria-checked={interval === 'year'}
          aria-label={content('Bill yearly', 'বার্ষিক বিল')}
          onClick={() => onChange(interval === 'year' ? 'month' : 'year')}
          className="flex cursor-pointer gap-1 rounded-full bg-foreground/6 p-1 outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
        >
          {(['month', 'year'] as const).map((value) => (
            <span
              key={value}
              data-active={interval === value}
              className="flex h-10 items-center rounded-full px-4 whitespace-nowrap text-muted-foreground transition-colors data-[active=true]:bg-card data-[active=true]:text-foreground data-[active=true]:shadow-xs dark:data-[active=true]:bg-muted dark:data-[active=true]:inset-shadow-[0_1px_0_0_var(--glass-soft-top)]"
            >
              {value === 'month' ? content('Monthly', 'মাসিক') : content('Yearly', 'বার্ষিক')}
            </span>
          ))}
        </button>
        {savePercent > 0 ? (
          <span
            className="flex h-6 items-center rounded-full bg-primary/10 px-2.5 text-xs font-semibold text-primary"
            data-testid="save-up-to"
          >
            {content(`Save up to ${savePercent}%`, `${formatNumber(savePercent, 'bn')}% পর্যন্ত সাশ্রয়`)}
          </span>
        ) : null}
      </div>
    )
  return (
    <div className={cn('flex flex-wrap items-center justify-center gap-3 text-sm font-medium', className)}>
      <label htmlFor={switchId} className={cn(interval === 'month' ? 'text-foreground' : 'text-muted-foreground')}>
        {content('Monthly', 'মাসিক')}
      </label>
      {/* Plain CSS switch (same look as ui/switch): this variant is the landing's, which must not load Animate UI / motion. */}
      <button
        id={switchId}
        type="button"
        role="switch"
        aria-checked={interval === 'year'}
        aria-label={content('Bill yearly', 'বার্ষিক বিল')}
        onClick={() => onChange(interval === 'year' ? 'month' : 'year')}
        className="group/switch relative inline-flex h-[18.4px] w-[32px] shrink-0 cursor-pointer items-center rounded-full border border-transparent bg-input outline-none after:absolute after:-inset-x-3 after:-inset-y-2 focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 aria-checked:bg-primary dark:bg-input/80 dark:aria-checked:bg-primary"
      >
        <span className="pointer-events-none block size-4 rounded-full bg-background transition-transform motion-reduce:transition-none group-aria-checked/switch:translate-x-[calc(100%-2px)] dark:bg-foreground dark:group-aria-checked/switch:bg-primary-foreground" />
      </button>
      <span className={cn(interval === 'year' ? 'text-foreground' : 'text-muted-foreground')}>{content('Yearly', 'বার্ষিক')}</span>
      {savePercent > 0 ? (
        <span className="text-primary" data-testid="save-up-to">
          {content(`Save up to ${savePercent}%`, `${formatNumber(savePercent, 'bn')}% পর্যন্ত সাশ্রয়`)}
        </span>
      ) : null}
    </div>
  )
}

/**
 * One plan card (`/billing`, its checkout dialog and the landing's pricing; the same look everywhere): an opaque item
 * card for a glass section. The popular plan always glows pink; `selected` (the workspace's running plan) glows blue.
 * Inside: name, badge, description, the
 * per-month price for `interval` (struck list price + plain saving text, PR-D7), "Billed ৳N yearly",
 * the page's own button(s) as `children`, then limits and features.
 */
export function PlanCard({
  plan,
  interval,
  language,
  selected,
  titleAs: Title = 'h2',
  showOtherInterval = false,
  as: Root = 'li',
  children,
}: {
  plan: PublicPlan
  interval: SubscriptionInterval
  language: Language
  /** The workspace's running plan: glows blue (the popular plan always glows pink). */
  selected?: boolean
  /** Landing (M8-T12): `h3` under the section's `h2`. */
  titleAs?: 'h2' | 'h3'
  /** Landing: also print the other interval's per-month price, so the page shows both without JS. */
  showOtherInterval?: boolean
  /** `div` when the card stands alone (inside the checkout dialog) instead of in the plans list. */
  as?: 'li' | 'div'
  /** The card's button(s), under the price. */
  children?: ReactNode
}) {
  const { content } = useLanguage()
  const titleId = useId()
  const yearly = interval === 'year' && plan.yearly !== null
  const price = yearly && plan.yearly ? plan.yearly : plan.monthly
  const discounted = price.perMonthBdt !== price.listPerMonthBdt
  const pick = (text: { en: string; bn: string } | null) => (text ? (language === 'bn' ? text.bn : text.en) : null)
  const badge = pick(plan.badge)
  const description = pick(plan.description)

  const body = (
    <>
      <div className="flex flex-col gap-1.5">
        <div className="flex items-center gap-2">
          <Title id={titleId} className="text-lg font-semibold">
            {plan.name}
          </Title>
          {badge ? <Badge variant={plan.highlighted ? 'secondary' : 'outline'}>{badge}</Badge> : null}
        </div>
        {description ? <p className="text-sm text-pretty text-muted-foreground">{description}</p> : null}
      </div>

      <div className="flex flex-col gap-1">
        <p className="flex flex-wrap items-baseline gap-x-2">
          <span className="text-4xl font-bold tracking-tight tabular-nums">
            {formatTaka(price.perMonthBdt, language)}
          </span>
          <span className="text-sm text-muted-foreground">{content('/month', '/মাস')}</span>
          {discounted ? (
            <s className="text-sm text-muted-foreground tabular-nums" data-testid="list-price">
              {formatTaka(price.listPerMonthBdt, language)}
            </s>
          ) : null}
        </p>
        {price.saving ? <p className="text-sm font-medium text-primary">{content(price.saving.label, price.saving.labelBn)}</p> : null}
        {yearly ? (
          <p className="text-xs text-muted-foreground">
            {content(`Billed ${formatTaka(price.chargedBdt, 'en')} yearly`, `বছরে ${formatTaka(price.chargedBdt, 'bn')} বিল`)}
          </p>
        ) : interval === 'year' ? (
          <p className="text-xs text-muted-foreground">{content('Monthly billing only', 'শুধু মাসিক বিল')}</p>
        ) : null}
        {showOtherInterval && plan.yearly ? (
          <p className="text-xs text-muted-foreground" data-testid="other-interval-price">
            {yearly
              ? content(
                  `or ${formatTaka(plan.monthly.perMonthBdt, 'en')}/month billed monthly`,
                  `অথবা মাসিক বিলে ${formatTaka(plan.monthly.perMonthBdt, 'bn')}/মাস`,
                )
              : content(
                  `or ${formatTaka(plan.yearly.perMonthBdt, 'en')}/month billed yearly (${formatTaka(plan.yearly.chargedBdt, 'en')})`,
                  `অথবা বার্ষিক বিলে ${formatTaka(plan.yearly.perMonthBdt, 'bn')}/মাস (${formatTaka(plan.yearly.chargedBdt, 'bn')})`,
                )}
          </p>
        ) : null}
      </div>

      {children}

      <ul className="flex flex-col gap-2 border-t pt-4 text-sm">
        {PLAN_LIMIT_KEYS.map((key) => (
          <li key={key} className="flex items-start gap-2">
            <Check className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden />
            {limitLabel(key, plan.limits[key], content, language)}
          </li>
        ))}
        {PLAN_FEATURE_KEYS.map((key) => {
          const included = plan.features[key]
          return (
            <li
              key={key}
              className={cn(
                'flex items-start gap-2',
                !included && 'text-muted-foreground',
              )}
            >
              {included ? (
                <Check className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden />
              ) : (
                <Minus className="mt-0.5 size-4 shrink-0" aria-hidden />
              )}
              <span>
                {featureLabel(key, content)}
                {included ? null : <span className="sr-only"> {content('(not included)', '(নেই)')}</span>}
              </span>
            </li>
          )
        })}
      </ul>
    </>
  )

  return (
    <Root
      aria-labelledby={Root === 'li' ? titleId : undefined}
      data-testid={Root === 'li' ? 'plan-card' : 'plan-card-detail'}
      data-highlighted={plan.highlighted || undefined}
      data-selected={selected || undefined}
    >
      {/* Item card on a glass section (design.md §12). The popular plan always glows pink (glow-secondary); the running
          plan (`selected`) glows blue. No ring: the 1px edge highlight is on the filling child, because the glow layers
          paint over the card's own inset shadows. */}
      <Card
        variant="inner"
        data-selected={selected || plan.highlighted || undefined}
        data-popular={plan.highlighted || undefined}
        className="group h-full rounded-xl py-0 data-[selected=true]:glow-wave data-[selected=true]:not-data-[popular=true]:shadow-[0_14px_32px_-12px_color-mix(in_oklch,var(--primary)_60%,transparent)] data-[popular=true]:glow-secondary data-[popular=true]:shadow-[0_14px_32px_-12px_color-mix(in_oklch,var(--secondary)_60%,transparent)]"
      >
        {/* `relative`: the page may pin a corner badge (billing's "Your current plan") to this box. */}
        <div className="relative flex h-full flex-col gap-5 rounded-[inherit] p-6 group-data-[selected=true]:inset-ring group-data-[selected=true]:inset-ring-(--glass-edge-top)">
          {body}
        </div>
      </Card>
    </Root>
  )
}
