import { useQuery } from '@tanstack/react-query'
import { createFileRoute } from '@tanstack/react-router'
import { LifeBuoy, Plus, Sparkles } from 'lucide-react'
import { useState } from 'react'
import { DashboardError } from '@/components/dashboard/dashboard-charts'
import { NewReplyBadge, NewTicketForm, ReadOnlyNotice, SECTION_TITLE, StatusPill, TicketThread } from '@/components/support/ticket-views'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { EmptyState } from '@/components/ui/empty-state'
import { Skeleton } from '@/components/ui/skeleton'
import { useLanguage } from '@/hooks/use-language'
import { toApiError } from '@/lib/api'
import { formatCommentTime } from '@/lib/comments-feed'
import type { ContentFn } from '@/lib/auth-errors'
import { categoryLabel, loadErrorMessage, ticketsQueryOptions, validateSupportSearch, type TicketCategory } from '@/lib/support-tickets'

/**
 * C13 `/support` (M7-T12; Module 7 D1–D5). `?ticket=<id>` opens a thread (the reply email links there).
 * D1: the API decides what each role sees. D2: impersonated = read-only. D5: list polls 60 s, thread 15 s.
 */
export const Route = createFileRoute('/_app/support')({
  head: () => ({ meta: [{ title: 'Support | ShieldComment BD' }, { name: 'robots', content: 'noindex' }] }),
  validateSearch: validateSupportSearch,
  component: SupportPage,
})

function SupportPage() {
  const { session } = Route.useRouteContext()
  const { content } = useLanguage()
  const workspaceId = session.session.activeOrganizationId
  const impersonated = Boolean(session.session.impersonatedBy)
  const { ticket } = Route.useSearch()
  const navigate = Route.useNavigate()
  // Lives here so the "New ticket" button can sit in the page header; closed again whenever a ticket opens.
  // `true` = blank form; a draft = prefilled from a starter topic on the empty list.
  const [creating, setCreating] = useState<boolean | TicketDraft>(false)
  const open = (id: string | undefined) => {
    setCreating(false)
    void navigate({ search: { ticket: id } })
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-4">
        <div>
          <h1 className="text-[22px] leading-7 page-title">{content('Support', 'সাপোর্ট')}</h1>
          <p className="mt-1 text-[15px] text-muted-foreground">
            {content('Ask our team for help and follow the replies.', 'আমাদের টিমের কাছে সাহায্য চান এবং উত্তরগুলো দেখুন।')}
          </p>
        </div>
        {workspaceId && !ticket && !impersonated && !creating ? (
          <Button className="h-10 px-5" onClick={() => setCreating(true)}>
            <Plus aria-hidden />
            {content('New ticket', 'নতুন টিকিট')}
          </Button>
        ) : null}
      </div>
      {!workspaceId ? (
        <p className="text-sm text-muted-foreground">
          {content('No workspace is selected for this account yet.', 'এই অ্যাকাউন্টে এখনো কোনো ওয়ার্কস্পেস বেছে নেওয়া হয়নি।')}
        </p>
      ) : ticket ? (
        <TicketThread workspaceId={workspaceId} ticketId={ticket} impersonated={impersonated} onBack={() => open(undefined)} />
      ) : (
        <>
          {impersonated ? (
            <ReadOnlyNotice />
          ) : creating ? (
            <NewTicketForm
              workspaceId={workspaceId}
              initial={creating === true ? undefined : creating}
              onCancel={() => setCreating(false)}
              onCreated={open}
            />
          ) : null}
          <TicketList workspaceId={workspaceId} onOpen={open} onNew={impersonated || creating ? undefined : (draft) => setCreating(draft ?? true)} />
        </>
      )}
    </div>
  )
}

type TicketDraft = { category: TicketCategory; subject: string }

/** Common reasons people write in; picking one prefills the new ticket. */
const starterTopics = (content: ContentFn): TicketDraft[] => [
  { category: 'TECHNICAL', subject: content('Connecting my Facebook Page', 'আমার ফেসবুক পেজ কানেক্ট করা') },
  { category: 'BILLING', subject: content('Billing & plans', 'বিলিং ও প্ল্যান') },
  { category: 'TECHNICAL', subject: content('A comment was hidden by mistake', 'একটি কমেন্ট ভুল করে হাইড হয়েছে') },
]

function TicketList({
  workspaceId,
  onOpen,
  onNew,
}: {
  workspaceId: string
  onOpen: (id: string) => void
  /** Missing while read-only (impersonated) or while the form is already open. */
  onNew?: (draft?: TicketDraft) => void
}) {
  const { content, language } = useLanguage()
  const list = useQuery(ticketsQueryOptions(workspaceId))
  const items = list.data?.items ?? []

  if (list.isError && !list.data)
    return (
      <DashboardError
        title={content('Couldn’t load your tickets', 'আপনার টিকিট লোড করা যায়নি')}
        message={loadErrorMessage(toApiError(list.error), content)}
        onRetry={() => void list.refetch()}
        retrying={list.isFetching}
      />
    )

  return (
    // One glass section; each ticket is an inner card (rounded-2xl − p-2 = rounded-xl).
    <Card className="gap-0 rounded-2xl p-2">
      <div className="px-4 pt-3.5 pb-4">
        <h2 className={SECTION_TITLE}>{content('Tickets', 'টিকিট')}</h2>
      </div>
      {list.isPending ? (
        <div className="flex flex-col gap-2.5">
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} data-testid="ticket-skeleton" className="h-18 w-full rounded-xl bg-foreground/6" />
          ))}
        </div>
      ) : items.length === 0 ? (
        <EmptyState
          testId="tickets-empty"
          icon={LifeBuoy}
          title={content('No tickets, no trouble', 'টিকিট নেই, ঝামেলাও নেই')}
          body={content(
            'Looks like everything’s running smoothly. Stuck on something? Open a ticket and our team will reply right here.',
            'মনে হচ্ছে সব ঠিকঠাক চলছে। কোথাও আটকে গেলে একটি টিকিট খুলুন, আমাদের টিম এখানেই উত্তর দেবে।',
          )}
          action={
            onNew ? (
              <Button className="h-10 px-5" onClick={() => onNew()}>
                <Plus aria-hidden />
                {content('Ask for help', 'সাহায্য চান')}
              </Button>
            ) : undefined
          }
        >
          {onNew ? (
            <div className="flex w-full max-w-2xl flex-col gap-2 text-left">
              <p className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
                <Sparkles className="size-3.5" aria-hidden />
                {content('Or start from a common topic', 'অথবা একটি সাধারণ বিষয় দিয়ে শুরু করুন')}
              </p>
              <div className="grid gap-2 sm:grid-cols-3">
                {starterTopics(content).map((topic) => (
                  <button
                    key={topic.subject}
                    type="button"
                    onClick={() => onNew(topic)}
                    className="flex flex-col gap-1 rounded-lg border border-border bg-card p-3 text-left transition-colors hover:border-primary/40 hover:bg-primary/5 focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
                  >
                    <span className="text-sm font-medium text-pretty">{topic.subject}</span>
                    <span className="text-xs text-muted-foreground">{categoryLabel(topic.category, content)}</span>
                  </button>
                ))}
              </div>
            </div>
          ) : null}
        </EmptyState>
      ) : (
        <ul aria-label={content('Tickets', 'টিকিট')} className="flex flex-col gap-2.5">
          {items.map((item) => (
            <li key={item.id}>
              <Card variant="inner" className="gap-0 rounded-xl py-0">
                <button
                  type="button"
                  onClick={() => onOpen(item.id)}
                  className="flex w-full flex-col gap-2.5 rounded-[inherit] p-4 text-left transition-colors outline-none hover:bg-foreground/4 focus-visible:bg-foreground/4 focus-visible:inset-ring-2 focus-visible:inset-ring-ring/60 sm:flex-row sm:items-center sm:justify-between sm:gap-4"
                >
                  <span className="flex min-w-0 flex-col gap-1">
                    <span className="text-sm font-medium text-balance wrap-anywhere">{item.subject}</span>
                    <span className="text-xs text-muted-foreground">
                      <span>{categoryLabel(item.category, content)}</span> · {item.requester.name} · {formatCommentTime(item.lastMessageAt ?? item.createdAt, language)}
                    </span>
                  </span>
                  <span className="flex shrink-0 flex-wrap items-center gap-2">
                    {item.hasNewReply ? <NewReplyBadge /> : null}
                    <StatusPill status={item.status} />
                  </span>
                </button>
              </Card>
            </li>
          ))}
        </ul>
      )}
    </Card>
  )
}
