import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { createFileRoute, Link } from '@tanstack/react-router'
import { ArrowRight, Check, Inbox, SearchX } from 'lucide-react'
import { FacebookIcon } from '@/components/meta/brand-icons'
import {
  ImpersonationConnectNotice,
  MetaConnectButton,
  MetaConnectError,
} from '@/components/meta/meta-connect'
import { MetaNotice, MetaReturnNotices, PagesLoadErrorNotice } from '@/components/meta/meta-notice'
import { PageLimitPill } from '@/components/meta/page-identity'
import { PageToggleRow } from '@/components/meta/page-toggle-row'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { EmptyState } from '@/components/ui/empty-state'
import { Skeleton } from '@/components/ui/skeleton'
import { useLanguage } from '@/hooks/use-language'
import { useMetaConnect } from '@/hooks/use-meta-connect'
import type { ApiError } from '@/lib/api'
import {
  togglePage,
  validateMetaReturnSearch,
  workspacePagesQueryKey,
  workspacePagesQueryOptions,
  type MetaReturnSearch,
  type TogglePageResponse,
  type WorkspacePage,
} from '@/lib/meta-pages'
import { cn } from '@/lib/utils'

/**
 * C3 onboarding wizard (M3-T10): 1 connect Facebook (+ the Instagram accounts linked to its Pages, D4)
 * → 2 switch on the Pages to protect (plan limit, D10) → 3 finish → /dashboard. Skippable at any time.
 * Shown after sign-in / sign-up while the workspace has 0 active Pages (D13, `postAuthDestination`);
 * the OAuth callback returns here with `?meta=connected[&skipped=N]` or `?meta=error&reason=…` (D6).
 * Impersonated sessions can't connect (D5: backend 403) but may toggle Pages.
 */
export const Route = createFileRoute('/_app/onboarding')({
  validateSearch: (search: Record<string, unknown>): MetaReturnSearch => validateMetaReturnSearch(search),
  head: () => ({ meta: [{ title: 'Get started | ShieldComment BD' }, { name: 'robots', content: 'noindex' }] }),
  component: OnboardingPage,
})

interface ToggleVariables {
  page: WorkspacePage
  isActive: boolean
}

function OnboardingPage() {
  const { session } = Route.useRouteContext()
  const search = Route.useSearch()
  const { content } = useLanguage()
  const workspaceId = session.session.activeOrganizationId
  const impersonated = Boolean(session.session.impersonatedBy)

  return (
    <div className="flex w-full flex-col gap-6 py-2 sm:py-6">
      <header className="flex flex-col items-center gap-2 text-center">
        <p className="rounded-full bg-foreground/6 px-3 py-1 text-xs font-medium text-muted-foreground">
          {content('Get started', 'শুরু করুন')}
        </p>
        <h1 className="mx-auto text-2xl page-title text-balance sm:text-3xl">
          {content('Connect your Facebook Page and Instagram', 'আপনার ফেসবুক পেজ ও ইনস্টাগ্রাম কানেক্ট করুন')}
        </h1>
        <p className="max-w-xl text-[15px] text-pretty text-muted-foreground">
          {content(
            'ShieldComment hides scam and abusive comments on the Pages and Instagram accounts you connect.',
            'আপনি যে পেজ ও ইনস্টাগ্রাম অ্যাকাউন্ট কানেক্ট করবেন, সেখানে ShieldComment স্ক্যাম ও আপত্তিকর কমেন্ট হাইড করবে।',
          )}
        </p>
      </header>
      {workspaceId ? (
        <OnboardingWizard workspaceId={workspaceId} impersonated={impersonated} search={search} />
      ) : (
        <>
          <MetaNotice tone="error" kind="no-workspace">
            {content(
              'Your account has no active workspace yet, so nothing can be connected. Contact support.',
              'আপনার অ্যাকাউন্টে এখনো কোনো সক্রিয় ওয়ার্কস্পেস নেই, তাই কিছু কানেক্ট করা যাচ্ছে না। সাপোর্টে যোগাযোগ করুন।',
            )}
          </MetaNotice>
          <WizardFooter canFinish={false} />
        </>
      )}
    </div>
  )
}

function OnboardingWizard({
  workspaceId,
  impersonated,
  search,
}: {
  workspaceId: string
  impersonated: boolean
  search: MetaReturnSearch
}) {
  const { content } = useLanguage()
  const queryClient = useQueryClient()
  const pages = useQuery(workspacePagesQueryOptions(workspaceId))

  const connect = useMetaConnect(workspaceId, '/onboarding')

  // No optimistic update here (that's C6): the switch moves once the refetched list says so. The PATCH
  // answer has no `pageLimit`, so the list (+ count) is always refetched, after errors too (a 409 means
  // our copy was stale).
  const toggle = useMutation<TogglePageResponse, ApiError, ToggleVariables>({
    mutationFn: ({ page, isActive }) => togglePage(workspaceId, page.id, isActive),
    onSettled: () => queryClient.invalidateQueries({ queryKey: workspacePagesQueryKey(workspaceId) }),
  })

  const items = pages.data?.items ?? []
  const pageLimit = pages.data?.pageLimit
  const connected = items.length > 0
  const activeCount = pageLimit?.activeCount ?? 0
  const currentStep = !connected ? 1 : activeCount === 0 ? 2 : 3

  return (
    <>
      <Stepper current={currentStep} />

      <MetaReturnNotices search={search} connection={pages.data?.connection} />

      <Card className="gap-0 rounded-2xl p-2">
        <div className="px-4 pt-3.5 pb-4">
          <h2 className="flex items-center gap-2.5 text-xl font-medium">
            <StepBadge step={1} done={connected} />
            {connected
              ? content('Facebook connected', 'ফেসবুক কানেক্ট হয়েছে')
              : content('Connect Facebook', 'ফেসবুক কানেক্ট করুন')}
          </h2>
        </div>
        <Card variant="inner" className="gap-4 rounded-xl p-4">
          <div className="flex items-start gap-3">
            <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-foreground/6 text-foreground">
              <FacebookIcon className="size-5" />
            </span>
            <div className="flex min-w-0 flex-col gap-3">
              <p className="text-sm text-pretty text-muted-foreground">
                {connected
                  ? content(
                      'Added a Page or linked an Instagram account on Facebook? Reconnect to bring it in.',
                      'ফেসবুকে নতুন পেজ যোগ করেছেন বা ইনস্টাগ্রাম অ্যাকাউন্ট যুক্ত করেছেন? সেটি আনতে আবার কানেক্ট করুন।',
                    )
                  : content(
                      'Log in with Facebook and pick the Pages to protect. Instagram business accounts linked to those Pages come along automatically.',
                      'ফেসবুক দিয়ে লগ ইন করে যে পেজগুলো সুরক্ষিত রাখতে চান সেগুলো বেছে নিন। ওই পেজগুলোর সাথে যুক্ত ইনস্টাগ্রাম বিজনেস অ্যাকাউন্টও স্বয়ংক্রিয়ভাবে যুক্ত হবে।',
                    )}
              </p>
              {!connected && (
                <ul className="flex flex-col gap-2 text-sm text-foreground">
                  <li className="flex items-start gap-2">
                    <Check className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden />
                    {content('You are an admin of the Facebook Page.', 'আপনি ফেসবুক পেজটির অ্যাডমিন।')}
                  </li>
                  <li className="flex items-start gap-2">
                    <Check className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden />
                    {content(
                      'For Instagram: a Business or Creator account linked to that Page.',
                      'ইনস্টাগ্রামের জন্য: ওই পেজের সাথে যুক্ত একটি বিজনেস বা ক্রিয়েটর অ্যাকাউন্ট।',
                    )}
                  </li>
                </ul>
              )}
            </div>
          </div>
          {impersonated ? (
            <ImpersonationConnectNotice />
          ) : (
            <MetaConnectButton
              connect={connect}
              variant={connected ? 'outline' : 'default'}
              className="w-full sm:w-fit"
              label={
                connected
                  ? content('Reconnect Facebook', 'আবার ফেসবুক কানেক্ট করুন')
                  : content('Continue with Facebook', 'ফেসবুক দিয়ে চালিয়ে যান')
              }
            />
          )}
          <MetaConnectError connect={connect} />
        </Card>
      </Card>

      <Card className="gap-0 rounded-2xl p-2">
        <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-3 px-4 pt-3.5 pb-4">
          <div className="min-w-0 flex-1 basis-64">
            <h2 className="flex items-center gap-2.5 text-xl font-medium">
              <StepBadge step={2} done={activeCount > 0} />
              {content('Choose Pages to protect', 'কোন পেজ সুরক্ষিত রাখবেন বেছে নিন')}
            </h2>
            <p className="mt-1 text-sm text-pretty text-muted-foreground">
              {content(
                'New Pages start switched off. Switch on the ones ShieldComment should watch.',
                'নতুন পেজ বন্ধ অবস্থায় থাকে। যেগুলো ShieldComment নজরে রাখবে সেগুলো চালু করুন।',
              )}
            </p>
          </div>
          {pageLimit ? <PageLimitPill pageLimit={pageLimit} className="border-transparent bg-foreground/6" /> : null}
        </div>
        {pages.isPending ? (
          <div className="flex flex-col gap-2.5" aria-busy="true">
            <Skeleton className="h-18 w-full rounded-xl bg-foreground/6" />
            <Skeleton className="h-18 w-full rounded-xl bg-foreground/6" />
          </div>
        ) : pages.isError ? (
          <PagesLoadErrorNotice error={pages.error} retrying={pages.isFetching} onRetry={() => void pages.refetch()} />
        ) : items.length === 0 ? (
          search.meta === 'connected' ? (
            <EmptyState
              testId="onboarding-pages-empty"
              icon={SearchX}
              title={content('Facebook came back empty-handed', 'ফেসবুক খালি হাতে ফিরেছে')}
              body={content(
                'Facebook didn’t share any Pages with us. Reconnect and tick at least one Page in the Facebook window.',
                'ফেসবুক আমাদের সাথে কোনো পেজ শেয়ার করেনি। আবার কানেক্ট করে ফেসবুকের উইন্ডোতে অন্তত একটি পেজে টিক দিন।',
              )}
              action={
                impersonated ? undefined : (
                  <MetaConnectButton connect={connect} className="h-10 px-5" label={content('Reconnect Facebook', 'আবার ফেসবুক কানেক্ট করুন')} />
                )
              }
            />
          ) : (
            // The connect CTA is step 1 right above, so this one only points there.
            <EmptyState
              testId="onboarding-pages-empty"
              icon={Inbox}
              title={content('Your Pages will land here', 'আপনার পেজগুলো এখানে আসবে')}
              body={content(
                'Your Pages will show up here after you connect Facebook. Then flip a switch and ShieldComment starts guarding the comments.',
                'ফেসবুক কানেক্ট করার পর আপনার পেজগুলো এখানে দেখাবে। তারপর একটা সুইচ চালু করলেই ShieldComment কমেন্ট পাহারা দেওয়া শুরু করবে।',
              )}
            />
          )
        ) : (
          <ul className="flex flex-col gap-2.5" aria-label={content('Your Pages', 'আপনার পেজসমূহ')}>
            {items.map((page) => (
              <PageToggleRow
                key={page.id}
                page={page}
                disabled={toggle.isPending}
                pending={toggle.isPending && toggle.variables?.page.id === page.id}
                failure={
                  !toggle.isPending && toggle.error && toggle.variables?.page.id === page.id
                    ? { error: toggle.error, target: toggle.variables.isActive }
                    : null
                }
                onToggle={(isActive) => toggle.mutate({ page, isActive })}
              />
            ))}
          </ul>
        )}
      </Card>

      <WizardFooter canFinish={activeCount > 0} />
    </>
  )
}

function StepBadge({ step, done }: { step: number; done: boolean }) {
  return (
    <span
      className={cn(
        'flex size-7 shrink-0 items-center justify-center rounded-full text-sm font-semibold',
        done ? 'bg-primary/10 text-primary' : 'bg-foreground/6 text-muted-foreground',
      )}
      aria-hidden
    >
      {done ? <Check className="size-4" /> : step}
    </span>
  )
}

function Stepper({ current }: { current: 1 | 2 | 3 }) {
  const { content } = useLanguage()
  const steps = [
    content('Connect', 'কানেক্ট'),
    content('Choose Pages', 'পেজ বাছাই'),
    content('Finish', 'শেষ'),
  ]
  return (
    <ol aria-label={content('Setup steps', 'সেটআপের ধাপ')} className="mx-auto flex w-fit max-w-full gap-1 rounded-full bg-foreground/6 p-1 text-sm font-medium">
      {steps.map((label, index) => {
        const step = index + 1
        const state = step < current ? 'done' : step === current ? 'current' : 'upcoming'
        return (
          <li
            key={label}
            aria-current={state === 'current' ? 'step' : undefined}
            data-state={state}
            // Same segmented rail as the Monthly / Yearly switch: the current step is the raised pill.
            className="flex h-10 min-w-0 items-center gap-1.5 rounded-full px-3 text-muted-foreground transition-colors data-[state=current]:bg-card data-[state=current]:text-foreground data-[state=current]:shadow-xs sm:px-4 dark:data-[state=current]:bg-muted dark:data-[state=current]:inset-shadow-[0_1px_0_0_var(--glass-soft-top)]"
          >
            {state === 'done' ? <Check className="size-4 shrink-0" aria-hidden /> : null}
            <span className="truncate">{label}</span>
          </li>
        )
      })}
    </ol>
  )
}

function WizardFooter({ canFinish }: { canFinish: boolean }) {
  const { content } = useLanguage()
  const finishLabel = content('Finish setup', 'সেটআপ শেষ করুন')
  return (
    <div className="flex flex-col-reverse items-stretch gap-3 sm:flex-row sm:items-center sm:justify-between">
      <Button asChild variant="ghost" className="h-11 px-5">
        <Link to="/dashboard">{content('Skip for now', 'এখন থাক')}</Link>
      </Button>
      <div className="flex flex-col items-stretch gap-1.5 sm:items-end">
        {canFinish ? (
          <Button asChild className="h-11 px-6">
            <Link to="/dashboard">
              {finishLabel}
              <ArrowRight aria-hidden />
            </Link>
          </Button>
        ) : (
          <>
            <Button className="h-11 px-6" disabled aria-describedby="finish-hint">
              {finishLabel}
              <ArrowRight aria-hidden />
            </Button>
            <p id="finish-hint" className="text-center text-xs text-muted-foreground sm:text-right">
              {content('Switch on at least one Page to finish.', 'শেষ করতে অন্তত একটি পেজ চালু করুন।')}
            </p>
          </>
        )}
      </div>
    </div>
  )
}
