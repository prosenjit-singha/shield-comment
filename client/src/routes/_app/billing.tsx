import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { createFileRoute, Link } from '@tanstack/react-router'
import { ArrowLeft, CircleCheck, CircleDashed, CircleX, Clock, CreditCard, Printer, ReceiptText, Undo2, X, type LucideIcon } from 'lucide-react'
import { useEffect, useId, useRef, useState, useSyncExternalStore, type FormEvent } from 'react'
import { DashboardError } from '@/components/dashboard/dashboard-charts'
import { MetaNotice } from '@/components/meta/meta-notice'
import { IntervalSwitch, PlanCard } from '@/components/plans/plan-card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog'
import { EmptyState } from '@/components/ui/empty-state'
import { Input } from '@/components/ui/input'
import { Sheet, SheetContent, SheetDescription, SheetTitle } from '@/components/ui/sheet'
import { Skeleton } from '@/components/ui/skeleton'
import { Switch } from '@/components/ui/switch'
import { useLanguage } from '@/hooks/use-language'
import { toApiError, type ApiError } from '@/lib/api'
import type { ContentFn } from '@/lib/auth-errors'
import {
  autoRenewErrorMessage,
  checkoutErrorMessage,
  goToGateway,
  INVOICES_PAGE_SIZE,
  invoiceQueryOptions,
  invoicesQueryKey,
  invoicesQueryOptions,
  PAYMENT_POLL_MAX,
  paymentStatusQueryOptions,
  previewCoupon,
  promotionMonths,
  removeSavedCard,
  setAutoRenew,
  startCheckout,
  validateBillingSearch,
  type CheckoutInput,
  type CheckoutResult,
  type CouponPreview,
  type InvoiceStatus,
  type InvoiceView,
  type PaymentReturn,
} from '@/lib/billing'
import {
  billingSummaryQueryKey,
  billingSummaryQueryOptions,
  type AutoRenewView,
  type BillingSummary,
  type BillingSummaryStatus,
  type SubscriptionInterval,
} from '@/lib/billing-summary'
import { formatDhakaDate } from '@/lib/data-deletion'
import type { Language } from '@/lib/language'
import { formatNumber, formatTaka, planButtonShimmer, planButtonVariant, plansQueryKey, plansQueryOptions, startTrial, trialErrorMessage, type PublicPlan } from '@/lib/plans'
import { teamQueryOptions } from '@/lib/team'
import { cn } from '@/lib/utils'

/**
 * C10 `/billing` (M8-T10; D2, D4–D7, M8-D7b, M8-D15). Current plan + status + comments bar from the
 * billing summary, renewal (D4: from 7 days before the end), pending / scheduled notices, auto-renew
 * (only when available), invoices, then the plans section (the former `/plans` page: interval rail, plan
 * cards, "Start free N-day trial" while `trialEligible` → `/onboarding`) as the picker, coupon preview and "Pay" → SSLCommerz (or the
 * ৳0 path straight to the success state). `?payment=&tranId=` is the SSLCommerz return (M8-T5);
 * `pending` polls the payment until it settles. D2: only the owner pays; admins, moderators and
 * impersonated sessions read everything without the buttons (the role comes from `GET …/team`).
 * M8-T11 (D8, D11): `?plan=<slug>&interval=` preselects that plan and opens its checkout (owner only);
 * owner + admin see the invoices list; `?invoice=<id>` shows one invoice alone, printable (the shell
 * chrome is `print:hidden`, the browser's "Save as PDF" makes the PDF).
 */
export const Route = createFileRoute('/_app/billing')({
  head: () => ({ meta: [{ title: 'Billing | ShieldComment BD' }, { name: 'robots', content: 'noindex' }] }),
  validateSearch: validateBillingSearch,
  component: BillingPage,
})

function BillingPage() {
  const { session } = Route.useRouteContext()
  const { content } = useLanguage()
  const workspaceId = session.session.activeOrganizationId
  const { invoice } = Route.useSearch()
  if (workspaceId && invoice) return <InvoiceDetail workspaceId={workspaceId} invoiceId={invoice} />
  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-[22px] leading-7 page-title">{content('Billing', 'বিলিং')}</h1>
        <p className="mt-1 text-[15px] text-muted-foreground">
          {content('Your plan, usage and payments. Pay with bKash, Nagad or card.', 'আপনার প্ল্যান, ব্যবহার ও পেমেন্ট। বিকাশ, নগদ বা কার্ডে পেমেন্ট করুন।')}
        </p>
      </div>
      {workspaceId ? (
        <BillingView workspaceId={workspaceId} userId={session.user.id} impersonated={Boolean(session.session.impersonatedBy)} />
      ) : (
        <p className="text-sm text-muted-foreground">{content('No workspace selected.', 'কোনো ওয়ার্কস্পেস বাছাই করা নেই।')}</p>
      )}
    </div>
  )
}

interface Selection {
  planId: string
  interval: SubscriptionInterval
}

const DESKTOP_QUERY = '(min-width: 768px)'
/** `md` and up. The server and the first client render say desktop; phones correct themselves on mount. */
function useIsDesktop(): boolean {
  return useSyncExternalStore(
    (onChange) => {
      const media = window.matchMedia(DESKTOP_QUERY)
      media.addEventListener('change', onChange)
      return () => media.removeEventListener('change', onChange)
    },
    () => window.matchMedia(DESKTOP_QUERY).matches,
    () => true,
  )
}

function BillingView({ workspaceId, userId, impersonated }: { workspaceId: string; userId: string; impersonated: boolean }) {
  const { content, language } = useLanguage()
  const queryClient = useQueryClient()
  const search = Route.useSearch()
  const navigate = Route.useNavigate()
  const summary = useQuery(billingSummaryQueryOptions(workspaceId))
  const plans = useQuery(plansQueryOptions)
  const team = useQuery(teamQueryOptions(workspaceId))
  const [interval, setBillingInterval] = useState<SubscriptionInterval>(search.interval ?? 'month')
  const [picked, setSelected] = useState<string | null>(null)

  const role = team.data?.members.find((member) => member.userId === userId)?.role ?? null
  const canPay = role === 'owner' && !impersonated
  const readOnly = impersonated || (role !== null && role !== 'owner')
  const refreshSummary = () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: billingSummaryQueryKey(workspaceId) }),
      queryClient.invalidateQueries({ queryKey: invoicesQueryKey(workspaceId) }),
    ])

  // D11: `?plan=<slug>&interval=` (from the sign-up hand-off) until the owner picks another card or closes the checkout.
  const preselected = plans.data?.items.find((plan) => plan.slug === search.plan)?.id ?? null
  const selected = picked ?? preselected

  const selectedPlan = plans.data?.items.find((plan) => plan.id === selected) ?? null
  const selection: Selection | null = selectedPlan ? { planId: selectedPlan.id, interval: selectedPlan.yearly && interval === 'year' ? 'year' : 'month' } : null
  // Checkout opens over the page: a dialog (md+), a bottom sheet on phones.
  const desktop = useIsDesktop()
  const checkoutOpen = canPay && selectedPlan !== null && selection !== null
  // The closing animation still needs the plan it is closing.
  const shownRef = useRef<{ plan: PublicPlan; selection: Selection } | null>(null)
  if (selectedPlan && selection) shownRef.current = { plan: selectedPlan, selection }
  const shown = shownRef.current
  const choose = (planId: string) => setSelected(planId)
  const closeCheckout = () => {
    setSelected(null)
    if (search.plan) void navigate({ search: (prev) => ({ ...prev, plan: undefined, interval: undefined }), replace: true })
  }

  const trial = useMutation<BillingSummary, ApiError, string>({
    mutationFn: (planId) => startTrial(workspaceId, planId),
    onSuccess: async (next) => {
      queryClient.setQueryData(billingSummaryQueryKey(workspaceId), next)
      await navigate({ to: '/onboarding' })
    },
    // The trial may have ended or been used meanwhile: refresh what the cards are built from.
    onError: () => {
      void queryClient.invalidateQueries({ queryKey: plansQueryKey })
      void queryClient.invalidateQueries({ queryKey: billingSummaryQueryKey(workspaceId) })
    },
  })

  const paid = (tranId: string) => {
    setSelected(null)
    void refreshSummary()
    void navigate({ search: { payment: 'success', tranId } })
  }

  const renew = (data: BillingSummary) => {
    const current = plans.data?.items.find((plan) => plan.slug === data.plan?.slug)
    if (!current) return
    setSelected(current.id)
    setBillingInterval(data.interval ?? 'month')
  }

  return (
    <>
      {search.payment ? (
        <PaymentReturnNotice
          workspaceId={workspaceId}
          payment={search.payment}
          tranId={search.tranId}
          onSettled={() => void refreshSummary()}
          onDismiss={() => void navigate({ search: {}, replace: true })}
        />
      ) : null}
      {impersonated ? (
        <MetaNotice tone="info" kind="impersonation-read-only">
          {content(
            'You’re signed in as this client by support. Billing is read-only: nothing can be paid or changed in the client’s name.',
            'আপনি সাপোর্ট থেকে এই ক্লায়েন্ট হিসেবে লগ ইন করেছেন। বিলিং শুধু দেখা যাবে: ক্লায়েন্টের নামে কোনো পেমেন্ট বা পরিবর্তন করা যাবে না।',
          )}
        </MetaNotice>
      ) : readOnly ? (
        <MetaNotice tone="info" kind="owner-only">
          {content('Only the workspace owner can pay or change the plan.', 'শুধু ওয়ার্কস্পেসের মালিক পেমেন্ট বা প্ল্যান পরিবর্তন করতে পারেন।')}
        </MetaNotice>
      ) : null}

      {summary.isPending ? (
        <Skeleton data-testid="billing-skeleton" className="h-56 w-full rounded-2xl bg-foreground/6" />
      ) : summary.isError ? (
        <DashboardError
          title={content('Couldn’t load your billing', 'আপনার বিলিং লোড করা যায়নি')}
          message={toApiError(summary.error).isNetwork ? content('Check your connection and try again.', 'ইন্টারনেট সংযোগ দেখে আবার চেষ্টা করুন।') : content('Please try again.', 'আবার চেষ্টা করুন।')}
          onRetry={() => void summary.refetch()}
          retrying={summary.isFetching}
        />
      ) : (
        <>
          <SummaryCard summary={summary.data} canPay={canPay} canRenewWithPlans={plans.isSuccess} onRenew={() => renew(summary.data)} />
          {summary.data.autoRenew.available ? (
            <AutoRenewCard workspaceId={workspaceId} autoRenew={summary.data.autoRenew} canPay={canPay} onUnavailable={() => void refreshSummary()} />
          ) : null}
        </>
      )}

      {role === 'owner' || role === 'admin' ? <InvoicesSection workspaceId={workspaceId} /> : null}

      {/* The former `/plans` page, as the last section: heading, interval rail, one inner card per plan. */}
      <section id="plans" aria-labelledby="billing-plans" className="flex scroll-mt-6 flex-col gap-6 py-2 sm:py-6">
        <header className="flex flex-col items-center gap-2 text-center">
          <p className="text-sm font-medium text-primary">{content('Plans', 'প্ল্যান')}</p>
          <h2 id="billing-plans" className="text-2xl page-title text-balance sm:text-3xl">
            {content('Choose the plan for your business', 'আপনার ব্যবসার জন্য প্ল্যান বেছে নিন')}
          </h2>
          <p className="max-w-xl text-[15px] text-pretty text-muted-foreground">
            {content(
              'Every plan hides scam, poaching and abusive comments in Bangla, Banglish and English.',
              'প্রতিটি প্ল্যানে বাংলা, বাংলিশ ও ইংরেজিতে স্ক্যাম, কাস্টমার টানা ও আপত্তিকর কমেন্ট হাইড হয়।',
            )}
          </p>
          {plans.data?.items.some((plan) => plan.yearly !== null) ? (
            <IntervalSwitch interval={interval} onChange={setBillingInterval} savePercent={plans.data.yearlySaveUpToPercent} variant="rail" className="mt-2" />
          ) : null}
        </header>

        {trial.error ? (
          <MetaNotice tone="error" kind="trial-error" className="mx-auto w-full max-w-2xl">
            {trialErrorMessage(trial.error, content, impersonated)}
          </MetaNotice>
        ) : null}

        {plans.isPending ? (
          <Card className="gap-0 rounded-2xl p-2" aria-hidden>
            <div className="grid gap-2.5 md:grid-cols-3">
              {[0, 1, 2].map((key) => (
                <Skeleton key={key} className="h-96 rounded-xl bg-foreground/6" />
              ))}
            </div>
          </Card>
        ) : plans.isError ? (
          <MetaNotice
            tone="error"
            kind="plans-load-error"
            className="mx-auto w-full max-w-2xl"
            action={
              <Button variant="outline" className="h-10 shrink-0 px-4" onClick={() => void plans.refetch()}>
                {content('Try again', 'আবার চেষ্টা করুন')}
              </Button>
            }
          >
            {content('Couldn’t load the plans.', 'প্ল্যানগুলো লোড করা যায়নি।')}
          </MetaNotice>
        ) : plans.data.items.length > 0 ? (
          // One glass section; each plan is an inner card (rounded-2xl − p-2 = rounded-xl).
          <Card className="gap-0 rounded-2xl p-2">
            <ul className="grid gap-2.5 md:grid-cols-3">
              {plans.data.items.map((plan) => {
                const isCurrent = summary.data?.plan?.slug === plan.slug && (summary.data.status === 'ACTIVE' || summary.data.status === 'TRIALING')
                const isSelected = plan.id === selected
                const showTrial = plan.trial !== null && summary.data?.trialEligible === true
                return (
                  <PlanCard key={plan.id} plan={plan} interval={interval} language={language} selected={isCurrent} surface="inner">
                    {isCurrent ? (
                      // A tab in the card's top-right corner: same radius as the card there, so the two curves coincide.
                      <Badge variant="outline" className="absolute top-0 right-0 h-7 rounded-none rounded-tr-xl rounded-bl-xl border-transparent bg-secondary/10 px-3 text-xs font-semibold text-secondary">
                        {content('Your current plan', 'আপনার বর্তমান প্ল্যান')}
                      </Badge>
                    ) : null}
                    {!canPay ? null : showTrial && plan.trial ? (
                      <div className="flex flex-col gap-1.5">
                        <Button variant={planButtonVariant(plan)} size="lg" className={cn('h-10 w-full', planButtonShimmer(plan))} disabled={trial.isPending} onClick={() => trial.mutate(plan.id)}>
                          {trial.isPending && trial.variables === plan.id
                            ? content('Starting trial…', 'ট্রায়াল শুরু হচ্ছে…')
                            : content(`Start free ${plan.trial.days}-day trial`, `${formatNumber(plan.trial.days, 'bn')} দিনের ফ্রি ট্রায়াল শুরু করুন`)}
                        </Button>
                        <p className="text-center text-xs text-muted-foreground">
                          {content(
                            `${formatNumber(plan.trial.commentLimit, 'en')} comments included. No payment needed.`,
                            `${formatNumber(plan.trial.commentLimit, 'bn')}টি কমেন্ট সহ। কোনো পেমেন্ট লাগবে না।`,
                          )}
                        </p>
                      </div>
                    ) : (
                      // Picked for checkout: inverted (dark on light, white on dark). The running plan: primary, "Current Plan".
                      <Button
                        variant={isSelected ? 'default' : isCurrent ? 'default' : planButtonVariant(plan)}
                        size="lg"
                        className={cn(
                          'h-10 w-full',
                          isSelected
                            ? 'bg-foreground bg-none text-background shadow-none hover:bg-foreground/90 hover:brightness-100'
                            : isCurrent
                              ? undefined
                              : planButtonShimmer(plan),
                        )}
                        aria-pressed={isSelected}
                        onClick={() => choose(plan.id)}
                      >
                        {isSelected
                          ? content('Selected', 'বাছাই করা হয়েছে')
                          : isCurrent
                            ? summary.data?.status === 'TRIALING'
                              ? content(`Buy ${plan.name}`, `${plan.name} কিনুন`)
                              : content('Current Plan', 'বর্তমান প্ল্যান')
                            : content(`Choose ${plan.name}`, `${plan.name} বেছে নিন`)}
                      </Button>
                    )}
                  </PlanCard>
                )
              })}
            </ul>
          </Card>
        ) : (
          <p className="text-center text-sm text-muted-foreground">{content('No plans are available right now.', 'এই মুহূর্তে কোনো প্ল্যান নেই।')}</p>
        )}
      </section>

      {shown && desktop ? (
        <Dialog open={checkoutOpen} onOpenChange={(open) => (open ? undefined : closeCheckout())}>
          <DialogContent className="grid max-h-[calc(100dvh-2rem)] w-full max-w-4xl grid-cols-[minmax(0,21rem)_minmax(0,1fr)] gap-2 overflow-y-auto rounded-2xl p-2 sm:max-w-4xl">
            <DialogTitle className="sr-only">{content('Checkout', 'চেকআউট')}</DialogTitle>
            <DialogDescription className="sr-only">{shown.plan.name}</DialogDescription>
            <PlanCard as="div" plan={shown.plan} interval={shown.selection.interval} language={language} surface="inner" />
            <CheckoutPanel
              // A new plan / interval starts a fresh coupon preview and checkout.
              key={`${shown.selection.planId}:${shown.selection.interval}`}
              workspaceId={workspaceId}
              plan={shown.plan}
              selection={shown.selection}
              language={language}
              onPaid={paid}
            />
          </DialogContent>
        </Dialog>
      ) : null}

      {shown && !desktop ? (
        <Sheet open={checkoutOpen} onOpenChange={(open) => (open ? undefined : closeCheckout())}>
          <SheetContent side="bottom" from="bottom" className="max-h-[92dvh] gap-0 overflow-y-auto rounded-t-3xl px-2 pb-[max(env(safe-area-inset-bottom),0.5rem)]">
            <SheetTitle className="sr-only">{content('Checkout', 'চেকআউট')}</SheetTitle>
            <SheetDescription className="sr-only">{shown.plan.name}</SheetDescription>
            <CheckoutPanel
              key={`${shown.selection.planId}:${shown.selection.interval}`}
              workspaceId={workspaceId}
              plan={shown.plan}
              selection={shown.selection}
              language={language}
              onPaid={paid}
            />
          </SheetContent>
        </Sheet>
      ) : null}
    </>
  )
}

const SECTION_TITLE = 'text-xl font-medium text-foreground'

/** Status pill per summary status: live = success, trial = warning, ended = destructive tint, none = pending. */
const STATUS_PILL: Record<BillingSummaryStatus, { variant: 'success' | 'warning' | 'pending' | 'destructive'; icon: LucideIcon }> = {
  ACTIVE: { variant: 'success', icon: CircleCheck },
  TRIALING: { variant: 'warning', icon: Clock },
  EXPIRED: { variant: 'destructive', icon: CircleX },
  CANCELED: { variant: 'destructive', icon: CircleX },
  NONE: { variant: 'pending', icon: CircleDashed },
}
/** A tinted (destructive) badge at the status pills' size. */
const TINT_PILL = 'h-6.5 gap-1.5 pr-2.5 pl-1.5 text-[11px] font-semibold [&>svg]:size-3.5!'
const TILE_LABEL = 'text-[10px] leading-3.5 font-medium tracking-wider text-(--panel-dark-muted) uppercase'

const STATUS_LABEL: Record<BillingSummaryStatus, [string, string]> = {
  TRIALING: ['Trial', 'ট্রায়াল'],
  ACTIVE: ['Active', 'চালু'],
  EXPIRED: ['Expired', 'মেয়াদ শেষ'],
  CANCELED: ['Canceled', 'বাতিল'],
  NONE: ['No plan', 'কোনো প্ল্যান নেই'],
}

const intervalLabel = (interval: SubscriptionInterval, content: ContentFn) => (interval === 'year' ? content('Yearly', 'বার্ষিক') : content('Monthly', 'মাসিক'))

function SummaryCard({
  summary,
  canPay,
  canRenewWithPlans,
  onRenew,
}: {
  summary: BillingSummary
  canPay: boolean
  canRenewWithPlans: boolean
  onRenew: () => void
}) {
  const { content, language } = useLanguage()
  const [en, bn] = STATUS_LABEL[summary.status]
  const pill = STATUS_PILL[summary.status]
  const StatusIcon = pill.icon
  const date = (iso: string) => formatDhakaDate(iso, language)
  const termEnd = summary.renewal?.dueAt ?? summary.termEndsAt
  const { used, limit, resetsAt } = summary.comments
  const percent = limit > 0 ? Math.min(100, Math.round((used / limit) * 100)) : 0
  const tiles: [string, string, BillingSummary['pages']][] = [
    ['pages', content('Pages', 'পেজ'), summary.pages],
    ['workspaces', content('Workspaces', 'ওয়ার্কস্পেস'), summary.workspaces],
  ]

  return (
    <div className="flex flex-col gap-2.5" data-testid="billing-summary">
      {/* Feature panel: white text in both themes. The notices follow it on the page, not on the panel. */}
      <Card variant="dark" className="gap-0 rounded-2xl p-5">
        <div className="flex flex-wrap items-center gap-2.5">
          <h2 className="text-[22px] leading-7 font-semibold">{summary.plan?.name ?? content('No plan yet', 'এখনো কোনো প্ল্যান নেই')}</h2>
          <Badge
            variant={pill.variant}
            data-testid="billing-status"
            className={pill.variant === 'destructive' ? cn(TINT_PILL, 'bg-destructive/25 text-white dark:bg-destructive/25') : undefined}
          >
            <StatusIcon aria-hidden />
            {content(en, bn)}
          </Badge>
          {summary.interval && summary.status !== 'TRIALING' ? (
            <span className="panel-tile flex h-6.5 items-center rounded-full px-2.5 text-[11px] font-semibold">{intervalLabel(summary.interval, content)}</span>
          ) : null}
        </div>

        <p className="mt-1 text-[15px] text-(--panel-dark-muted)" data-testid="billing-term">
          {summary.status === 'TRIALING' && summary.trialEndsAt
            ? content(`Trial ends ${date(summary.trialEndsAt)}`, `ট্রায়াল শেষ হবে ${date(summary.trialEndsAt)}`)
            : summary.status === 'ACTIVE' && termEnd
              ? content(`Paid until ${date(termEnd)}`, `${date(termEnd)} পর্যন্ত পেমেন্ট করা আছে`)
              : summary.status !== 'NONE' && summary.termEndsAt
                ? content(`Ended ${date(summary.termEndsAt)}`, `${date(summary.termEndsAt)} তারিখে শেষ হয়েছে`)
                : content('You haven’t picked a plan yet.', 'আপনি এখনো কোনো প্ল্যান বেছে নেননি।')}
        </p>

        <div className="mt-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
          <div className="panel-tile col-span-2 flex min-w-0 flex-col gap-2 rounded-lg px-3.5 py-3">
            <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
              <span className={TILE_LABEL}>{content('Comments this period', 'এই সময়ের কমেন্ট')}</span>
              {resetsAt && limit > 0 ? (
                <span className="text-[11px] text-(--panel-dark-muted)">{content(`Resets ${date(resetsAt)}`, `${date(resetsAt)} তারিখে নতুন করে শুরু হবে`)}</span>
              ) : null}
            </div>
            <span className={limit > 0 ? 'text-2xl leading-8 font-semibold tracking-tight tabular-nums' : 'text-sm leading-8 text-(--panel-dark-muted)'}>
              {limit > 0
                ? `${formatNumber(used, language)} / ${formatNumber(limit, language)}`
                : content('No allowance without an active plan', 'চালু প্ল্যান ছাড়া কোনো কমেন্ট নেই')}
            </span>
            <div
              role="progressbar"
              aria-label={content('Comments used', 'ব্যবহৃত কমেন্ট')}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={percent}
              className="h-2 w-full overflow-hidden rounded-full bg-white/15"
            >
              <div className={limit > 0 && used >= limit ? 'h-full rounded-full bg-destructive' : 'h-full rounded-full bg-white'} style={{ width: `${percent}%` }} />
            </div>
          </div>
          {tiles.map(([key, label, usage]) => (
            <div key={key} className="panel-tile flex min-w-0 flex-col gap-2 rounded-lg px-3.5 py-3">
              <span className={TILE_LABEL}>{label}</span>
              <span className="text-2xl leading-8 font-semibold tracking-tight tabular-nums">
                {`${formatNumber(usage.used, language)} / ${formatNumber(usage.limit, language)}`}
              </span>
            </div>
          ))}
        </div>

        {summary.renewal && !summary.scheduled && !summary.renewal.canRenew ? (
          <p className="mt-4 text-sm text-(--panel-dark-muted)" data-testid="renewal-closed">
            {content(
              `Renewal opens 7 days before ${date(summary.renewal.dueAt)}.`,
              `${date(summary.renewal.dueAt)} এর ৭ দিন আগে থেকে রিনিউ করা যাবে।`,
            )}
          </p>
        ) : null}
        {summary.status === 'TRIALING' ? (
          <p className="mt-4 text-sm text-pretty text-(--panel-dark-muted) [[data-testid=renewal-closed]+&]:mt-1" data-kind="trial-to-paid">
            {content(
              'Paying now ends the trial: your paid term starts today with the plan’s full limits.',
              'এখন পেমেন্ট করলে ট্রায়াল শেষ হবে: পেইড মেয়াদ আজ থেকেই প্ল্যানের পুরো লিমিট নিয়ে শুরু হবে।',
            )}
          </p>
        ) : summary.status === 'ACTIVE' ? (
          <p className="mt-4 text-sm text-pretty text-(--panel-dark-muted) [[data-testid=renewal-closed]+&]:mt-1" data-kind="no-grace">
            {content(
              'If the term ends unpaid, moderation pauses at once. Nothing is deleted.',
              'পেমেন্ট ছাড়া মেয়াদ শেষ হলে সাথে সাথে মডারেশন বন্ধ হবে। কিছুই মুছে যাবে না।',
            )}
          </p>
        ) : null}
      </Card>

      {summary.renewal && !summary.scheduled && summary.renewal.canRenew ? (
        <MetaNotice
          tone="warning"
          kind="renewal-open"
          action={
            canPay ? (
              <Button size="sm" className="h-10 shrink-0 px-4" onClick={onRenew} disabled={!canRenewWithPlans}>
                {content('Renew', 'রিনিউ করুন')}
              </Button>
            ) : undefined
          }
        >
          {content(
            `Your term ends ${date(summary.renewal.dueAt)}. Renew now to keep moderation running; the new term starts when this one ends.`,
            `আপনার মেয়াদ শেষ হবে ${date(summary.renewal.dueAt)}। মডারেশন চালু রাখতে এখনই রিনিউ করুন; নতুন মেয়াদ এই মেয়াদ শেষ হলে শুরু হবে।`,
          )}
        </MetaNotice>
      ) : null}

      {summary.scheduled ? (
        <MetaNotice tone="info" kind="scheduled">
          {content(
            `Switches to ${summary.scheduled.planName} (${intervalLabel(summary.scheduled.interval, content)}) on ${date(summary.scheduled.startsAt)}. Already paid.`,
            `${date(summary.scheduled.startsAt)} তারিখে ${summary.scheduled.planName} (${intervalLabel(summary.scheduled.interval, content)}) প্ল্যানে বদলে যাবে। পেমেন্ট হয়ে গেছে।`,
          )}
        </MetaNotice>
      ) : null}

      {summary.pendingPayment ? (
        <MetaNotice tone="info" kind="pending-payment">
          {content(
            `A payment of ${formatTaka(summary.pendingPayment.amountBdt, 'en')} is in progress (transaction ${summary.pendingPayment.tranId}). If you closed the payment page, it’s cancelled after 60 minutes.`,
            `${formatTaka(summary.pendingPayment.amountBdt, 'bn')} এর একটি পেমেন্ট চলছে (ট্রানজেকশন ${summary.pendingPayment.tranId})। পেমেন্ট পেজ বন্ধ করে থাকলে ৬০ মিনিট পরে এটি বাতিল হয়ে যাবে।`,
          )}
        </MetaNotice>
      ) : null}

      {summary.status !== 'TRIALING' && summary.status !== 'ACTIVE' ? (
        <MetaNotice tone="warning" kind="paused">
          {content(
            'Moderation is paused. Choose a plan and pay to turn it back on. Nothing was deleted.',
            'মডারেশন বন্ধ আছে। আবার চালু করতে একটি প্ল্যান বেছে পেমেন্ট করুন। কিছুই মুছে যায়নি।',
          )}
        </MetaNotice>
      ) : null}
    </div>
  )
}

function AutoRenewCard({
  workspaceId,
  autoRenew,
  canPay,
  onUnavailable,
}: {
  workspaceId: string
  autoRenew: AutoRenewView
  canPay: boolean
  onUnavailable: () => void
}) {
  const { content } = useLanguage()
  const queryClient = useQueryClient()
  const switchId = useId()
  const save = (next: AutoRenewView) =>
    queryClient.setQueryData<BillingSummary>(billingSummaryQueryKey(workspaceId), (old) => (old ? { ...old, autoRenew: next } : old))
  const onError = (error: ApiError) => {
    if (error.code === 'AUTO_RENEW_UNAVAILABLE') onUnavailable()
  }
  const toggle = useMutation<AutoRenewView, ApiError, boolean>({ mutationFn: (enabled) => setAutoRenew(workspaceId, enabled), onSuccess: save, onError })
  const remove = useMutation<AutoRenewView, ApiError, void>({ mutationFn: () => removeSavedCard(workspaceId), onSuccess: save, onError })
  const error = toggle.error ?? remove.error
  const busy = toggle.isPending || remove.isPending

  return (
    <Card className="gap-0 rounded-2xl p-2" data-testid="auto-renew">
      <div className="flex items-center justify-between gap-4 px-4 pt-3.5 pb-4">
        <label htmlFor={switchId} className={SECTION_TITLE}>
          {content('Auto-renew', 'অটো-রিনিউ')}
        </label>
        <Switch
          id={switchId}
          checked={autoRenew.enabled}
          disabled={!canPay || busy}
          onCheckedChange={(checked) => {
            remove.reset()
            toggle.mutate(checked)
          }}
        />
      </div>
      <div className="flex flex-col gap-2.5">
        <Card variant="inner" className="rounded-xl p-4">
          <p className="text-sm text-pretty text-muted-foreground">
            {content(
              'When on, your card or mobile wallet is saved at your next payment. We charge it in the 24 hours before your term ends, with one retry. If that fails, renew by hand: we’ll email you.',
              'চালু থাকলে পরের পেমেন্টে আপনার কার্ড বা মোবাইল ওয়ালেট সেভ হবে। মেয়াদ শেষ হওয়ার আগের ২৪ ঘণ্টায় আমরা চার্জ করব, একবার আবার চেষ্টা সহ। তা ব্যর্থ হলে নিজে রিনিউ করুন: আমরা ইমেইল করব।',
            )}
          </p>
        </Card>
        {autoRenew.tokenSaved ? (
          <Card variant="inner" className="flex-row flex-wrap items-center justify-between gap-3 rounded-xl p-4">
            <div className="flex min-w-0 items-center gap-3">
              <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-foreground/6">
                <CreditCard className="size-4" aria-hidden />
              </span>
              <span className="text-sm font-medium">{content('A card or wallet is saved.', 'একটি কার্ড বা ওয়ালেট সেভ করা আছে।')}</span>
            </div>
            {canPay ? (
              <Button
                variant="destructive"
                size="sm"
                className="h-10 px-4"
                disabled={busy}
                onClick={() => {
                  toggle.reset()
                  remove.mutate()
                }}
              >
                {content('Remove saved card', 'সেভ করা কার্ড মুছুন')}
              </Button>
            ) : null}
          </Card>
        ) : null}
        {error ? (
          <MetaNotice tone="error" kind="auto-renew-error" className="rounded-xl">
            {autoRenewErrorMessage(error, content)}
          </MetaNotice>
        ) : null}
      </div>
    </Card>
  )
}

function CheckoutPanel({
  workspaceId,
  plan,
  selection,
  language,
  onPaid,
}: {
  workspaceId: string
  plan: PublicPlan
  selection: Selection
  language: Language
  onPaid: (tranId: string) => void
}) {
  const { content } = useLanguage()
  const couponId = useId()
  const [code, setCode] = useState('')
  const price = selection.interval === 'year' && plan.yearly ? plan.yearly : plan.monthly

  const coupon = useMutation<CouponPreview, ApiError, string>({
    mutationFn: (value) => previewCoupon(workspaceId, { ...selection, code: value }),
  })
  const checkout = useMutation<CheckoutResult, ApiError, CheckoutInput>({
    mutationFn: (input) => startCheckout(workspaceId, input),
    onSuccess: (result) => {
      if ('gatewayUrl' in result) goToGateway(result.gatewayUrl)
      else onPaid(result.tranId)
    },
  })
  const applied = coupon.isSuccess ? coupon.variables : undefined
  const leaving = checkout.isSuccess && 'gatewayUrl' in checkout.data

  const apply = (event: FormEvent) => {
    event.preventDefault()
    const value = code.trim()
    if (value) coupon.mutate(value)
  }

  // The amount to pay is the headline: the plan's charge, or the coupon preview's total once one is applied.
  const amount = coupon.data ? coupon.data.amountBdt : price.chargedBdt
  return (
    <div id="billing-checkout" className="flex min-w-0 flex-col gap-2.5" data-testid="checkout">
      <div className="flex flex-col gap-1 px-4 pt-3.5 pr-14 pb-2">
        <h2 id="billing-checkout-title" className={SECTION_TITLE}>
          {content('Checkout', 'চেকআউট')}
        </h2>
        <p className="text-sm text-muted-foreground" data-testid="checkout-plan">
          {`${plan.name} · ${intervalLabel(selection.interval, content)} · ${formatTaka(price.chargedBdt, language)}`}
        </p>
        <p className="mt-3 flex flex-wrap items-baseline gap-x-2" data-testid="checkout-amount">
          <span className="text-5xl leading-none font-extrabold tracking-tight tabular-nums">{formatTaka(amount, language)}</span>
          <span className="text-sm text-muted-foreground">
            {selection.interval === 'year' ? content('for one year', 'এক বছরের জন্য') : content('for one month', 'এক মাসের জন্য')}
          </span>
        </p>
      </div>

      <Card variant="inner" className="gap-4 rounded-xl p-4 ring-1 ring-border">
        <form onSubmit={apply} className="flex flex-col gap-2">
          <label htmlFor={couponId} className="text-sm font-medium">
            {content('Coupon code', 'কুপন কোড')}
          </label>
          <div className="flex gap-2">
            <Input
              id={couponId}
              placeholder={content('e.g. EID2026', 'যেমন: EID2026')}
              value={code}
              maxLength={64}
              autoComplete="off"
              className="h-10 min-w-0 px-4"
              aria-invalid={coupon.isError || undefined}
              onChange={(event) => {
                setCode(event.target.value)
                if (!coupon.isIdle) coupon.reset()
              }}
            />
            <Button type="submit" variant="outline" className="h-10 px-5" disabled={coupon.isPending || code.trim() === ''}>
              {content('Apply', 'প্রয়োগ করুন')}
            </Button>
          </div>
          {coupon.error ? (
            <p role="alert" className="text-sm text-destructive">
              {checkoutErrorMessage(coupon.error, content, false)}
            </p>
          ) : null}
        </form>

        {coupon.data ? <PriceLines preview={coupon.data} language={language} /> : null}
      </Card>

      {checkout.error ? (
        <MetaNotice tone="error" kind="checkout-error" network={checkout.error.isNetwork} className="rounded-xl">
          {checkoutErrorMessage(checkout.error, content, false)}
        </MetaNotice>
      ) : null}

      <div className="mt-auto flex flex-col gap-4 px-4 pt-2 pb-4">
        <p className="text-xs text-pretty text-muted-foreground">
          {content(
            'Upgrades start today and the unused days of your paid term come off the price. A smaller plan or monthly billing can be picked in the 7 days before renewal and starts when the current term ends. The exact amount is shown on the SSLCommerz payment page.',
            'আপগ্রেড আজ থেকেই শুরু হয় এবং পেইড মেয়াদের বাকি দিনের দাম বাদ যায়। ছোট প্ল্যান বা মাসিক বিল রিনিউয়ের আগের ৭ দিনে বেছে নেওয়া যায় এবং বর্তমান মেয়াদ শেষ হলে শুরু হয়। সঠিক পরিমাণ SSLCommerz পেমেন্ট পেজে দেখানো হয়।',
          )}
        </p>
        <Button
          size="lg"
          className="h-12 w-full text-base"
          disabled={checkout.isPending || leaving}
          onClick={() => checkout.mutate({ ...selection, ...(applied ? { couponCode: applied } : {}) })}
        >
          {checkout.isPending || leaving
            ? content('Opening the payment page…', 'পেমেন্ট পেজ খোলা হচ্ছে…')
            : content('Pay with bKash / Nagad / card', 'বিকাশ / নগদ / কার্ডে পেমেন্ট করুন')}
        </Button>
      </div>
    </div>
  )
}

function PriceLines({ preview, language }: { preview: CouponPreview; language: Language }) {
  const { content } = useLanguage()
  const { price } = preview
  const minus = (amount: number) => `− ${formatTaka(amount, language)}`
  const rows: [string, string, string][] = [['list', content('Plan price', 'প্ল্যানের দাম'), formatTaka(price.listChargedBdt, language)]]
  if (price.discount) rows.push(['discount', content(price.discount.label, price.discount.labelBn), minus(price.discount.amountBdt)])
  if (price.coupon)
    rows.push(['coupon', `${content('Coupon', 'কুপন')} ${price.coupon.code ?? ''} · ${content(price.coupon.label, price.coupon.labelBn)}`, minus(price.coupon.amountBdt)])
  if (price.creditBdt > 0) rows.push(['credit', content('Unused days of your current term', 'বর্তমান মেয়াদের বাকি দিন'), minus(price.creditBdt)])
  return (
    <dl className="flex flex-col gap-2 border-t border-border pt-4 text-sm" data-testid="price-lines">
      {rows.map(([key, label, value]) => (
        <div key={key} className="flex justify-between gap-3" data-line={key}>
          <dt className="text-muted-foreground">{label}</dt>
          <dd className="shrink-0 tabular-nums">{value}</dd>
        </div>
      ))}
      <div className="flex justify-between gap-3 border-t border-border pt-2 text-base font-semibold" data-line="total">
        <dt>{content('To pay', 'মোট দিতে হবে')}</dt>
        <dd className="tabular-nums">{formatTaka(preview.amountBdt, language)}</dd>
      </div>
    </dl>
  )
}

/** M8-T5 return: success / failed / cancelled are final; `pending` polls the payment until it settles. */
function PaymentReturnNotice({
  workspaceId,
  payment,
  tranId,
  onSettled,
  onDismiss,
}: {
  workspaceId: string
  payment: PaymentReturn
  tranId: string | undefined
  onSettled: () => void
  onDismiss: () => void
}) {
  const { content } = useLanguage()
  const queryClient = useQueryClient()
  const options = paymentStatusQueryOptions(workspaceId, tranId ?? '')
  const status = useQuery({ ...options, enabled: payment === 'pending' && tranId !== undefined })
  // The observer result has no fetch count; `dataUpdatedAt` (read here) re-renders on every poll.
  const polls = status.dataUpdatedAt ? (queryClient.getQueryState(options.queryKey)?.dataUpdateCount ?? 0) : 0
  const settled = status.data?.status
  useEffect(() => {
    if (settled === 'PAID') onSettled()
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once per settled status
  }, [settled])

  let outcome: 'success' | 'failed' | 'cancelled' | 'confirming' | 'slow' | 'unknown'
  if (payment !== 'pending') outcome = payment
  else if (!tranId || status.isError) outcome = 'unknown'
  else if (!status.data) outcome = 'confirming'
  else if (settled === 'PAID') outcome = 'success'
  else if (settled === 'PENDING') outcome = polls >= PAYMENT_POLL_MAX ? 'slow' : 'confirming'
  else outcome = 'failed'

  const text: Record<typeof outcome, string> = {
    success: content('Payment received. Your plan is active.', 'পেমেন্ট পাওয়া গেছে। আপনার প্ল্যান চালু হয়েছে।'),
    failed: content('The payment didn’t go through, so nothing changed. You can try again.', 'পেমেন্ট সম্পন্ন হয়নি, তাই কিছুই বদলায়নি। আবার চেষ্টা করতে পারেন।'),
    cancelled: content('You cancelled the payment. Nothing was charged.', 'আপনি পেমেন্ট বাতিল করেছেন। কোনো টাকা কাটা হয়নি।'),
    confirming: content('Confirming your payment…', 'আপনার পেমেন্ট নিশ্চিত করা হচ্ছে…'),
    slow: content(
      'Still confirming your payment. This can take a few minutes: refresh this page later. Your plan turns on as soon as it’s confirmed.',
      'পেমেন্ট এখনো নিশ্চিত করা হচ্ছে। কয়েক মিনিট লাগতে পারে: পরে এই পেজটি রিফ্রেশ করুন। নিশ্চিত হলেই আপনার প্ল্যান চালু হবে।',
    ),
    unknown: content(
      'We couldn’t check this payment yet. Refresh this page in a few minutes.',
      'এই পেমেন্টটি এখনো যাচাই করা যায়নি। কয়েক মিনিট পরে পেজটি রিফ্রেশ করুন।',
    ),
  }
  const tone = outcome === 'success' ? 'success' : outcome === 'failed' ? 'error' : outcome === 'cancelled' ? 'warning' : 'info'

  return (
    <MetaNotice
      tone={tone}
      kind={`payment:${outcome}`}
      action={
        <Button variant="ghost" size="icon" className="size-10 shrink-0 self-end sm:self-auto" aria-label={content('Dismiss', 'বন্ধ করুন')} onClick={onDismiss}>
          <X aria-hidden />
        </Button>
      }
    >
      {text[outcome]}
      {tranId ? (
        <span className="block text-xs text-muted-foreground">
          {content('Transaction ID', 'ট্রানজেকশন আইডি')}: {tranId}
        </span>
      ) : null}
    </MetaNotice>
  )
}

const INVOICE_STATUS: Record<InvoiceStatus, [string, string]> = { PAID: ['Paid', 'পরিশোধিত'], REFUNDED: ['Refunded', 'ফেরত দেওয়া হয়েছে'] }

function InvoiceStatusBadge({ status }: { status: InvoiceStatus }) {
  const { content } = useLanguage()
  const [en, bn] = INVOICE_STATUS[status]
  return (
    <Badge
      variant={status === 'REFUNDED' ? 'destructive' : 'success'}
      className={status === 'REFUNDED' ? TINT_PILL : undefined}
      data-testid="invoice-status"
      data-status={status}
    >
      {status === 'REFUNDED' ? <Undo2 aria-hidden /> : <CircleCheck aria-hidden />}
      {content(en, bn)}
    </Badge>
  )
}

/** D2: owner + admin only (the caller hides it for moderators). Newest first, `INVOICES_PAGE_SIZE` a page. */
function InvoicesSection({ workspaceId }: { workspaceId: string }) {
  const { content, language } = useLanguage()
  const [skip, setSkip] = useState(0)
  const invoices = useQuery({ ...invoicesQueryOptions(workspaceId, skip), placeholderData: keepPreviousData })
  const total = invoices.data?.total ?? 0

  if (invoices.isError)
    return (
      <section aria-label={content('Invoices', 'ইনভয়েস')} data-testid="invoices">
        <DashboardError
          title={content('Couldn’t load your invoices', 'আপনার ইনভয়েস লোড করা যায়নি')}
          message={content('Please try again.', 'আবার চেষ্টা করুন।')}
          onRetry={() => void invoices.refetch()}
          retrying={invoices.isFetching}
        />
      </section>
    )

  return (
    <Card role="region" aria-labelledby="billing-invoices" className="gap-0 rounded-2xl p-2" data-testid="invoices">
      <div className="px-4 pt-3.5 pb-4">
        <h2 id="billing-invoices" className={SECTION_TITLE}>
          {content('Invoices', 'ইনভয়েস')}
        </h2>
      </div>
      {invoices.isPending ? (
        <Skeleton className="h-32 w-full rounded-xl bg-foreground/6" />
      ) : invoices.data.items.length === 0 ? (
        <EmptyState
          icon={ReceiptText}
          testId="invoices-empty"
          className="py-8"
          title={content('No invoices yet', 'এখনো কোনো ইনভয়েস নেই')}
          body={content(
            'Nothing to file yet. Each payment drops a printable invoice here, starting with your first plan.',
            'এখনো জমা রাখার কিছু নেই। প্রতিটি পেমেন্টের প্রিন্ট করার মতো ইনভয়েস এখানে আসবে, আপনার প্রথম প্ল্যান থেকেই।',
          )}
          action={
            <Button asChild variant="outline" className="h-10 px-5">
              <a href="#plans">
                <CreditCard aria-hidden />
                {content('See plans', 'প্ল্যান দেখুন')}
              </a>
            </Button>
          }
        />
      ) : (
        <>
          {/* Table in a section: opaque shell; three columns, so it fits a 375px screen without scrolling. */}
          <Card variant="solid" className="gap-0 overflow-x-auto rounded-xl py-0">
            <table className="w-full text-sm">
              <caption className="sr-only">{content('Invoices', 'ইনভয়েস')}</caption>
              <thead className="bg-muted text-muted-foreground">
                <tr className="h-11 *:px-3 *:font-normal sm:*:px-4">
                  <th scope="col" className="text-left">
                    {content('Invoice', 'ইনভয়েস')}
                  </th>
                  <th scope="col" className="text-right">
                    {content('Amount', 'পরিমাণ')}
                  </th>
                  <th scope="col" className="text-right">
                    {content('Status', 'অবস্থা')}
                  </th>
                </tr>
              </thead>
              <tbody>
                {invoices.data.items.map((item) => (
                  // The invoice number is the row's one link; its ::after covers the whole row.
                  <tr key={item.id} data-testid="invoice-row" className="relative border-t border-border transition-colors *:px-3 *:py-3 hover:bg-muted/60 sm:*:px-4 has-focus-visible:bg-muted/60">
                    <th scope="row" className="text-left font-normal">
                      <Link
                        to="/billing"
                        search={{ invoice: item.id }}
                        className="font-medium whitespace-nowrap tabular-nums outline-none after:absolute after:inset-0 focus-visible:underline"
                      >
                        {item.invoiceNumber}
                      </Link>
                      <span className="mt-0.5 block text-xs text-muted-foreground">
                        {`${formatDhakaDate(item.paidAt, language)} · ${item.plan.name} · ${intervalLabel(item.interval, content)}`}
                      </span>
                    </th>
                    <td className="w-px text-right font-medium whitespace-nowrap tabular-nums">{formatTaka(item.amountBdt, language)}</td>
                    <td className="w-px text-right whitespace-nowrap">
                      <InvoiceStatusBadge status={item.status} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Card>
          {total > INVOICES_PAGE_SIZE ? (
            <div className="flex items-center justify-between gap-3 px-2 pt-2.5 pb-0.5 text-sm">
              <Button variant="outline" size="sm" className="h-10 px-4" disabled={skip === 0} onClick={() => setSkip(Math.max(0, skip - INVOICES_PAGE_SIZE))}>
                {content('Newer', 'নতুনগুলো')}
              </Button>
              <span className="tabular-nums text-muted-foreground" data-testid="invoices-page">
                {content(
                  `${skip + 1}–${Math.min(skip + INVOICES_PAGE_SIZE, total)} of ${total}`,
                  `${formatNumber(total, 'bn')}টির মধ্যে ${formatNumber(skip + 1, 'bn')}–${formatNumber(Math.min(skip + INVOICES_PAGE_SIZE, total), 'bn')}`,
                )}
              </span>
              <Button
                variant="outline"
                size="sm"
                className="h-10 px-4"
                disabled={skip + INVOICES_PAGE_SIZE >= total}
                onClick={() => setSkip(skip + INVOICES_PAGE_SIZE)}
              >
                {content('Older', 'পুরোনোগুলো')}
              </Button>
            </div>
          ) : null}
        </>
      )}
    </Card>
  )
}

/** `?invoice=<id>`: the invoice alone (D8), with Back + Print; both buttons stay off paper. */
function InvoiceDetail({ workspaceId, invoiceId }: { workspaceId: string; invoiceId: string }) {
  const { content } = useLanguage()
  const invoice = useQuery(invoiceQueryOptions(workspaceId, invoiceId))
  const missing = invoice.isError && [403, 404].includes(toApiError(invoice.error).status)

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3 print:hidden">
        <Button asChild variant="outline" className="h-10 px-4">
          <Link to="/billing">
            <ArrowLeft aria-hidden />
            {content('Back to billing', 'বিলিংয়ে ফিরে যান')}
          </Link>
        </Button>
        {invoice.data ? (
          <Button className="h-10 px-4" onClick={() => window.print()}>
            <Printer aria-hidden />
            {content('Print or save as PDF', 'প্রিন্ট বা PDF হিসেবে সেভ করুন')}
          </Button>
        ) : null}
      </div>
      {invoice.isPending ? (
        <Skeleton className="h-96 w-full rounded-3xl" />
      ) : invoice.isError ? (
        <DashboardError
          title={content('Couldn’t load the invoice', 'ইনভয়েস লোড করা যায়নি')}
          message={missing ? content('This invoice isn’t available.', 'এই ইনভয়েসটি পাওয়া যাচ্ছে না।') : content('Please try again.', 'আবার চেষ্টা করুন।')}
          onRetry={() => void invoice.refetch()}
          retrying={invoice.isFetching}
        />
      ) : (
        <InvoiceDocument invoice={invoice.data} />
      )}
    </div>
  )
}

function InvoiceDocument({ invoice }: { invoice: InvoiceView }) {
  const { content, language } = useLanguage()
  const date = (iso: string) => formatDhakaDate(iso, language)
  const money = (amount: number) => formatTaka(amount, language)
  const minus = (amount: number) => `− ${money(amount)}`
  const { seller } = invoice
  const meta: [string, string, string][] = [
    ['date', content('Date paid', 'পেমেন্টের তারিখ'), date(invoice.paidAt)],
    ['plan', content('Plan', 'প্ল্যান'), `${invoice.plan.name} · ${intervalLabel(invoice.interval, content)}`],
    ['term', content('Term', 'মেয়াদ'), `${date(invoice.term.start)} – ${date(invoice.term.end)}`],
    [
      'method',
      content('Paid with', 'পেমেন্ট মাধ্যম'),
      invoice.gateway === 'PROMOTION' ? content('Promotion (nothing to pay)', 'প্রমোশন (কিছু দিতে হয়নি)') : invoice.gateway,
    ],
    ['tran', content('Transaction ID', 'ট্রানজেকশন আইডি'), invoice.tranId],
  ]
  const lines: [string, string, string][] = [['list', content('Plan price', 'প্ল্যানের দাম'), money(invoice.listPriceBdt)]]
  invoice.promotions.forEach((p, index) => {
    const label = [p.code ? `${content('Coupon', 'কুপন')} ${p.code}` : null, content(p.label, p.labelBn), promotionMonths(p.months, content)]
    lines.push([`promotion-${index}`, label.filter(Boolean).join(' · '), minus(p.amountOffBdt)])
  })
  if (invoice.creditBdt > 0) lines.push(['credit', content('Unused days of your previous term', 'আগের মেয়াদের বাকি দিন'), minus(invoice.creditBdt)])

  return (
    <Card className="gap-6 rounded-3xl p-6 sm:p-8 print:shadow-none print:ring-0" data-testid="invoice">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold">{content('Invoice', 'ইনভয়েস')}</h1>
          <p className="text-sm tabular-nums text-muted-foreground" data-testid="invoice-number">
            {invoice.invoiceNumber}
          </p>
        </div>
        <InvoiceStatusBadge status={invoice.status} />
      </div>

      {seller.name || seller.address ? (
        <div className="text-sm" data-testid="invoice-seller">
          {seller.name ? <p className="font-medium">{seller.name}</p> : null}
          {seller.address ? <p className="whitespace-pre-line text-muted-foreground">{seller.address}</p> : null}
        </div>
      ) : null}

      <dl className="grid gap-x-6 gap-y-2 text-sm sm:grid-cols-2">
        {meta.map(([key, label, value]) => (
          <div key={key} className="flex flex-col" data-meta={key}>
            <dt className="text-muted-foreground">{label}</dt>
            <dd className="break-all">{value}</dd>
          </div>
        ))}
      </dl>

      <dl className="flex flex-col gap-1.5 rounded-2xl bg-muted px-4 py-3 text-sm print:bg-transparent print:px-0" data-testid="invoice-lines">
        {lines.map(([key, label, value]) => (
          <div key={key} className="flex justify-between gap-3" data-line={key}>
            <dt className="text-muted-foreground">{label}</dt>
            <dd className="shrink-0 tabular-nums">{value}</dd>
          </div>
        ))}
        <div className="flex justify-between gap-3 border-t pt-1.5 font-semibold" data-line="total">
          <dt>{content('Total paid', 'মোট পরিশোধিত')}</dt>
          <dd className="tabular-nums">{money(invoice.chargedBdt)}</dd>
        </div>
      </dl>

      <div className="flex flex-col gap-1 text-xs text-muted-foreground">
        <p data-testid="invoice-vat">{content('All prices include VAT.', 'সব দামে ভ্যাট অন্তর্ভুক্ত।')}</p>
        {invoice.status === 'REFUNDED' ? (
          <p>{content('This payment was refunded.', 'এই পেমেন্টটি ফেরত দেওয়া হয়েছে।')}</p>
        ) : null}
      </div>
    </Card>
  )
}
