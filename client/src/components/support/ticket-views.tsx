import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { ArrowLeft, CircleCheck, CircleDashed, Clock, LifeBuoy, LoaderCircle, MessageCircleReply, Send, type LucideIcon } from 'lucide-react'
import { useId, useState, type FormEvent } from 'react'
import { AttachmentPicker, AttachmentThumb } from '@/components/support/attachments'
import { usePickedImages } from '@/components/support/use-picked-images'
import { DashboardError } from '@/components/dashboard/dashboard-charts'
import { MetaNotice } from '@/components/meta/meta-notice'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Skeleton } from '@/components/ui/skeleton'
import { useLanguage } from '@/hooks/use-language'
import { toApiError } from '@/lib/api'
import { formatCommentTime } from '@/lib/comments-feed'
import {
  bodyError,
  categoryLabel,
  createTicket,
  loadErrorMessage,
  replyToTicket,
  statusLabel,
  SUBJECT_MAX,
  subjectError,
  supportRootKey,
  TICKET_CATEGORIES,
  type TicketCategory,
  type TicketDetail,
  ticketQueryOptions,
  type TicketStatus,
  writeErrorMessage,
} from '@/lib/support-tickets'
import { cn } from '@/lib/utils'

/** Waiting for support = pending (grey), being worked on = warning (amber), done = success (green). */
const STATUS_PILL: Record<TicketStatus, { variant: 'success' | 'warning' | 'pending'; icon: LucideIcon }> = {
  OPEN: { variant: 'pending', icon: CircleDashed },
  IN_PROGRESS: { variant: 'warning', icon: Clock },
  RESOLVED: { variant: 'success', icon: CircleCheck },
}

export const SECTION_TITLE = 'text-xl font-medium text-foreground'

export function StatusPill({ status }: { status: TicketStatus }) {
  const { content } = useLanguage()
  const { variant, icon: Icon } = STATUS_PILL[status]
  return (
    <Badge variant={variant} data-status={status}>
      <Icon aria-hidden />
      <span>{statusLabel(status, content)}</span>
    </Badge>
  )
}

export function NewReplyBadge() {
  const { content } = useLanguage()
  return (
    <Badge data-testid="new-reply" className="h-6.5 gap-1.5 pr-2.5 pl-1.5 text-[11px] font-semibold [&>svg]:size-3.5!">
      <MessageCircleReply aria-hidden />
      <span>{content('New reply', 'নতুন উত্তর')}</span>
    </Badge>
  )
}

/** D2 (a): impersonated sessions read only; shown wherever writing is disabled. */
export function ReadOnlyNotice() {
  const { content } = useLanguage()
  return (
    <MetaNotice tone="info" kind="impersonation-read-only">
      {content(
        'You’re signed in as this client by support. You can read tickets, but new tickets and replies are off so nothing is sent in the client’s name.',
        'আপনি সাপোর্ট থেকে এই ক্লায়েন্ট হিসেবে লগ ইন করেছেন। টিকিট পড়তে পারবেন, কিন্তু ক্লায়েন্টের নামে কিছু যেন না যায় তাই নতুন টিকিট ও উত্তর বন্ধ।',
      )}
    </MetaNotice>
  )
}

function WriteError({ kind, error }: { kind: string; error: unknown }) {
  const { content } = useLanguage()
  const apiError = toApiError(error)
  return (
    <MetaNotice tone="error" kind={kind} network={apiError.isNetwork}>
      {writeErrorMessage(apiError, content)}
    </MetaNotice>
  )
}

// The opaque `Input` recipe, for the textarea and the native select inside inner cards.
const fieldClass =
  'w-full border border-input bg-card text-base shadow-xs transition-colors outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 aria-invalid:border-destructive aria-invalid:ring-3 aria-invalid:ring-destructive/20 md:text-sm dark:bg-input/30 dark:inset-shadow-[0_1px_0_0_var(--glass-soft-top)] dark:aria-invalid:border-destructive/50 dark:aria-invalid:ring-destructive/40'

function MessageField({
  id,
  label,
  value,
  error,
  onChange,
  disabled,
  placeholder,
}: {
  id: string
  label: string
  value: string
  error: string | null
  onChange: (value: string) => void
  disabled?: boolean
  placeholder?: string
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-sm font-medium">
        {label}
      </label>
      <textarea
        id={id}
        rows={4}
        placeholder={placeholder}
        value={value}
        disabled={disabled}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? `${id}-error` : undefined}
        onChange={(event) => onChange(event.target.value)}
        className={cn(fieldClass, 'min-h-28 rounded-xl px-4 py-3')}
      />
      {error ? (
        <span id={`${id}-error`} className="text-xs text-destructive">
          {error}
        </span>
      ) : null}
    </div>
  )
}

/** New ticket (D3 a: category, subject, message; D4 b screenshots). On success opens the thread. */
export function NewTicketForm({
  workspaceId,
  initial,
  onCancel,
  onCreated,
}: {
  workspaceId: string
  /** Prefill from a starter topic on the empty list. */
  initial?: { category: TicketCategory; subject: string }
  onCancel: () => void
  onCreated: (id: string) => void
}) {
  const { content } = useLanguage()
  const queryClient = useQueryClient()
  const id = useId()
  const [category, setCategory] = useState<TicketCategory | ''>(initial?.category ?? '')
  const [subject, setSubject] = useState(initial?.subject ?? '')
  const [body, setBody] = useState('')
  const [touched, setTouched] = useState(false)
  const picked = usePickedImages()

  const create = useMutation({
    mutationFn: () =>
      createTicket(workspaceId, { category: category as TicketCategory, subject: subject.trim(), body: body.trim(), files: picked.files }),
    onSuccess: (ticket: TicketDetail) => {
      queryClient.setQueryData(ticketQueryOptions(workspaceId, ticket.id).queryKey, ticket)
      void queryClient.invalidateQueries({ queryKey: [...supportRootKey(workspaceId), 'tickets'] })
      picked.clear()
      onCreated(ticket.id)
    },
  })

  const errors = {
    category: category ? null : content('Pick a category.', 'একটি ক্যাটাগরি বেছে নিন।'),
    subject: subjectError(subject, content),
    body: bodyError(body, content),
  }
  const show = (error: string | null) => (touched ? error : null)

  const submit = (event: FormEvent) => {
    event.preventDefault()
    setTouched(true)
    if (errors.category || errors.subject || errors.body) return
    create.mutate()
  }

  return (
    <Card className="gap-0 rounded-2xl p-2">
      <form onSubmit={submit} noValidate aria-labelledby={`${id}-title`}>
        <div className="px-4 pt-3.5 pb-4">
          <h2 id={`${id}-title`} className={SECTION_TITLE}>
            {content('New ticket', 'নতুন টিকিট')}
          </h2>
        </div>
        <Card variant="inner" className="gap-5 rounded-xl p-4">
          <div className="flex flex-col gap-1.5">
            <label htmlFor={`${id}-category`} className="text-sm font-medium">
              {content('Category', 'ক্যাটাগরি')}
            </label>
            <select
              id={`${id}-category`}
              value={category}
              aria-invalid={show(errors.category) ? true : undefined}
              onChange={(event) => setCategory(event.target.value as TicketCategory | '')}
              className={cn(fieldClass, 'h-10 rounded-full px-4')}
            >
              <option value="">{content('Choose…', 'বেছে নিন…')}</option>
              {TICKET_CATEGORIES.map((value) => (
                <option key={value} value={value}>
                  {categoryLabel(value, content)}
                </option>
              ))}
            </select>
            {show(errors.category) ? <span className="text-xs text-destructive">{errors.category}</span> : null}
          </div>
          <div className="flex flex-col gap-1.5">
            <label htmlFor={`${id}-subject`} className="text-sm font-medium">
              {content('Subject', 'বিষয়')}
            </label>
            <Input
              id={`${id}-subject`}
              placeholder={content('e.g. Comments are not being hidden', 'যেমন: কমেন্ট লুকানো হচ্ছে না')}
              value={subject}
              maxLength={SUBJECT_MAX}
              aria-invalid={show(errors.subject) ? true : undefined}
              onChange={(event) => setSubject(event.target.value)}
              className="h-10 px-4"
            />
            {show(errors.subject) ? <span className="text-xs text-destructive">{errors.subject}</span> : null}
          </div>
          <MessageField id={`${id}-body`} label={content('Message', 'মেসেজ')} placeholder={content('Tell us what happened and what you expected…', 'কী হয়েছে এবং আপনি কী আশা করেছিলেন, লিখুন…')} value={body} error={show(errors.body)} onChange={setBody} />
          <AttachmentPicker picked={picked} />
          {create.isError ? <WriteError kind="create-error" error={create.error} /> : null}
          <div className="flex flex-wrap justify-end gap-2">
            <Button type="button" variant="outline" className="h-10 px-5" onClick={onCancel}>
              {content('Cancel', 'বাতিল')}
            </Button>
            <Button type="submit" className="h-10 px-5" disabled={create.isPending} aria-busy={create.isPending || undefined}>
              {create.isPending ? <LoaderCircle className="animate-spin motion-reduce:animate-none" aria-hidden /> : <Send aria-hidden />}
              {content('Send ticket', 'টিকিট পাঠান')}
            </Button>
          </div>
        </Card>
      </form>
    </Card>
  )
}

function ReplyBox({ workspaceId, ticket }: { workspaceId: string; ticket: TicketDetail }) {
  const { content } = useLanguage()
  const queryClient = useQueryClient()
  const id = useId()
  const [body, setBody] = useState('')
  const [touched, setTouched] = useState(false)
  const picked = usePickedImages()

  const reply = useMutation({
    mutationFn: () => replyToTicket(workspaceId, ticket.id, { body: body.trim(), files: picked.files }),
    onSuccess: async () => {
      setBody('')
      setTouched(false)
      picked.clear()
      await queryClient.invalidateQueries({ queryKey: supportRootKey(workspaceId) })
    },
  })

  const error = touched ? bodyError(body, content) : null
  const submit = (event: FormEvent) => {
    event.preventDefault()
    setTouched(true)
    if (bodyError(body, content)) return
    reply.mutate()
  }

  return (
    <Card variant="inner" className="rounded-xl p-4">
      <form onSubmit={submit} noValidate className="flex flex-col gap-4">
        <MessageField id={`${id}-reply`} label={content('Your reply', 'আপনার উত্তর')} placeholder={content('Write your reply…', 'আপনার উত্তর লিখুন…')} value={body} error={error} onChange={setBody} />
        {ticket.status === 'RESOLVED' ? (
          <p className="text-xs text-muted-foreground">
            {content('This ticket is resolved. Replying opens it again.', 'এই টিকিটটি সমাধান হয়েছে। উত্তর দিলে এটি আবার খুলবে।')}
          </p>
        ) : null}
        <AttachmentPicker picked={picked} />
        {reply.isError ? <WriteError kind="reply-error" error={reply.error} /> : null}
        <Button type="submit" className="h-10 self-end px-5" disabled={reply.isPending} aria-busy={reply.isPending || undefined}>
          {reply.isPending ? <LoaderCircle className="animate-spin motion-reduce:animate-none" aria-hidden /> : <Send aria-hidden />}
          {content('Send reply', 'উত্তর পাঠান')}
        </Button>
      </form>
    </Card>
  )
}

/** One ticket's public thread (the API never sends internal notes) + reply box; polls every 15 s (D5 a). */
export function TicketThread({
  workspaceId,
  ticketId,
  impersonated,
  onBack,
}: {
  workspaceId: string
  ticketId: string
  impersonated: boolean
  onBack: () => void
}) {
  const { content, language } = useLanguage()
  const thread = useQuery(ticketQueryOptions(workspaceId, ticketId))
  const ticket = thread.data

  return (
    <div className="flex flex-col gap-4">
      <Button variant="outline" className="h-10 self-start px-4" onClick={onBack}>
        <ArrowLeft aria-hidden />
        {content('All tickets', 'সব টিকিট')}
      </Button>
      {thread.isError && !ticket ? (
        <DashboardError
          title={content('Couldn’t load this ticket', 'এই টিকিটটি লোড করা যায়নি')}
          message={loadErrorMessage(toApiError(thread.error), content)}
          onRetry={() => void thread.refetch()}
          retrying={thread.isFetching}
        />
      ) : !ticket ? (
        <Skeleton data-testid="thread-skeleton" className="h-48 w-full rounded-2xl bg-foreground/6" />
      ) : (
        <>
          <Card className="gap-0 rounded-2xl p-2">
            <header className="flex flex-col gap-2 px-4 pt-3.5 pb-4">
              <div className="flex flex-wrap items-center gap-2">
                <StatusPill status={ticket.status} />
                <span className="text-xs text-muted-foreground">{categoryLabel(ticket.category, content)}</span>
              </div>
              <h2 className={cn(SECTION_TITLE, 'text-balance wrap-anywhere')}>{ticket.subject}</h2>
            </header>
            <div className="flex flex-col gap-2.5">
              <ol aria-label={content('Messages', 'মেসেজ')} className="flex flex-col gap-2.5">
                {ticket.messages.map((message) => {
                  const support = message.senderRole === 'ADMIN'
                  return (
                    // Support replies sit left with a faint primary tint; the workspace's own messages sit right, plain.
                    <li key={message.id} data-sender={message.senderRole} className={cn('flex', support ? 'justify-start' : 'justify-end')}>
                      <Card
                        variant="inner"
                        className={cn(
                          'w-fit max-w-[92%] min-w-[min(100%,15rem)] gap-2 rounded-xl p-4 sm:max-w-[80%]',
                          support && 'bg-linear-to-br from-card-inner from-40% to-primary/10 dark:to-primary/15',
                        )}
                      >
                        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 text-xs text-muted-foreground">
                          <span className="flex items-center gap-1.5 font-medium text-foreground">
                            {support ? <LifeBuoy className="size-3.5 text-primary" aria-hidden /> : null}
                            <span>{support ? content('Support', 'সাপোর্ট') : message.sender.name}</span>
                          </span>
                          <time dateTime={message.createdAt}>{formatCommentTime(message.createdAt, language)}</time>
                        </div>
                        <p className="text-sm wrap-anywhere whitespace-pre-wrap">{message.body}</p>
                        {message.attachments.length > 0 ? (
                          <div className="flex flex-wrap gap-2">
                            {message.attachments.map((attachment, index) => (
                              <AttachmentThumb key={attachment.id} attachment={attachment} index={index} />
                            ))}
                          </div>
                        ) : null}
                      </Card>
                    </li>
                  )
                })}
              </ol>
              {impersonated ? null : <ReplyBox key={ticket.id} workspaceId={workspaceId} ticket={ticket} />}
            </div>
          </Card>
          {impersonated ? <ReadOnlyNotice /> : null}
        </>
      )}
    </div>
  )
}
