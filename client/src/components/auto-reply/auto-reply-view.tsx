import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Link } from '@tanstack/react-router'
import { Lock, MessageSquareReply, Pencil, Plus, Power, Sparkles, Trash2 } from 'lucide-react'
import { useId, useState } from 'react'
import { DashboardError } from '@/components/dashboard/dashboard-charts'
import { MetaNotice } from '@/components/meta/meta-notice'
import { ChipEditor, ChoiceGroup } from '@/components/rules/rule-controls'
import { itemClass, RuleSection, SwitchRow } from '@/components/rules/rules-form'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { EmptyState } from '@/components/ui/empty-state'
import { Label } from '@/components/ui/label'
import { Skeleton } from '@/components/ui/skeleton'
import { Switch } from '@/components/ui/switch'
import { cn } from 'cn'
import { useLanguage } from '@/hooks/use-language'
import { toApiError, type ApiError } from '@/lib/api'
import {
  AUTO_REPLY_MAX_PHRASES,
  AUTO_REPLY_PHRASE_MAX_CHARS,
  AUTO_REPLY_TEXT_MAX_CHARS,
  autoReplyErrorMessage,
  autoReplyQueryKey,
  autoReplyQueryOptions,
  deleteTemplate,
  normalizePhrase,
  saveTemplate,
  setAutoReplyEnabled,
  type AutoReplyOverview,
  type AutoReplyTemplate,
  type TemplateInput,
} from '@/lib/auto-reply'
import { MODERATION_CATEGORIES } from '@/lib/comments-feed'
import { categoryLabel, formatCount } from '@/lib/dashboard-summary'
import type { ContentFn } from '@/lib/auth-errors'
import type { ModerationCategory } from '@/lib/moderation-policy'

/** AR-T1/T2 `/auto-reply`: the on/off rule + the templates (AI result + the user's meaning → en/bn reply). */
export function AutoReplyView({ workspaceId }: { workspaceId: string }) {
  const { content, language } = useLanguage()
  const overview = useQuery(autoReplyQueryOptions(workspaceId))

  if (overview.data) return <AutoReplyScreen workspaceId={workspaceId} overview={overview.data} />
  if (overview.isError) {
    const error = toApiError(overview.error)
    if (error.status === 403) {
      return (
        <Card data-testid="auto-reply-forbidden" className="flex-row items-start gap-3 rounded-2xl p-6 text-sm text-pretty text-muted-foreground">
          <Lock className="mt-0.5 size-4 shrink-0" aria-hidden />
          <p>{content('Only workspace owners and admins can manage auto-replies.', 'শুধু ওয়ার্কস্পেসের মালিক ও অ্যাডমিন অটো-রিপ্লাই পরিচালনা করতে পারেন।')}</p>
        </Card>
      )
    }
    return (
      <DashboardError
        title={content('Couldn’t load your auto-replies', 'আপনার অটো-রিপ্লাই লোড করা যায়নি')}
        message={autoReplyErrorMessage(error, content, language)}
        onRetry={() => void overview.refetch()}
        retrying={overview.isFetching}
      />
    )
  }
  return (
    <div className="flex flex-col gap-6" aria-busy="true">
      {[0, 1].map((i) => (
        <Skeleton key={i} className="h-40 w-full rounded-2xl" />
      ))}
    </div>
  )
}

function AutoReplyScreen({ workspaceId, overview }: { workspaceId: string; overview: AutoReplyOverview }) {
  const { content, language } = useLanguage()
  const queryClient = useQueryClient()
  // A saved template, a new one (optionally prefilled from a starter example), or nothing.
  const [editing, setEditing] = useState<AutoReplyTemplate | { starter: TemplateDraft | null } | null>(null)
  const creating = editing !== null && !('id' in editing)
  const refresh = () => queryClient.invalidateQueries({ queryKey: autoReplyQueryKey(workspaceId) })

  const toggle = useMutation<AutoReplyOverview, ApiError, boolean>({
    mutationFn: (enabled) => setAutoReplyEnabled(workspaceId, enabled),
    onSuccess: (data) => queryClient.setQueryData(autoReplyQueryKey(workspaceId), data),
  })
  const remove = useMutation<void, ApiError, string>({
    mutationFn: (id) => deleteTemplate(workspaceId, id),
    onSuccess: refresh,
  })
  const toggleTemplate = useMutation<AutoReplyTemplate, ApiError, { id: string; enabled: boolean }>({
    mutationFn: ({ id, enabled }) => saveTemplate(workspaceId, id, { enabled }),
    onSuccess: refresh,
  })
  const changeError = remove.error ?? toggleTemplate.error

  const { limit, templates } = overview
  const full = templates.length >= limit
  const used = `${formatCount(templates.length, language)}/${formatCount(limit, language)}`
  const plansLink = (
    <Link to="/billing" className="font-medium text-primary underline-offset-4 hover:underline">
      {content('See plans', 'প্ল্যান দেখুন')}
    </Link>
  )

  return (
    <div className="flex flex-col gap-6">
      <RuleSection icon={Power} title={content('Rule', 'নিয়ম')} testId="auto-reply-rule">
        <Card variant="inner" className={itemClass}>
          <SwitchRow
            label={content('Send auto-replies', 'অটো-রিপ্লাই পাঠান')}
            description={content(
              'When the AI result and the meaning of a comment match a switched-on template, its reply is posted once.',
              'কমেন্টের AI ফলাফল ও অর্থ কোনো চালু টেমপ্লেটের সাথে মিললে সেই উত্তরটি একবার পোস্ট হয়।',
            )}
            checked={overview.enabled}
            disabled={toggle.isPending}
            onChange={(enabled) => toggle.mutate(enabled)}
          />
          {toggle.isError ? (
            <MetaNotice className="rounded-xl" tone="error" kind="auto-reply-toggle" network={toggle.error.isNetwork}>
              {autoReplyErrorMessage(toggle.error, content, language)}
            </MetaNotice>
          ) : null}
        </Card>
      </RuleSection>

      <RuleSection
        action={
          limit > 0 && templates.length > 0 ? (
            <Button className="h-10 px-4" disabled={full || creating} onClick={() => setEditing({ starter: null })}>
              <Plus aria-hidden />
              {content('New template', 'নতুন টেমপ্লেট')}
            </Button>
          ) : null
        }
        icon={MessageSquareReply}
        title={content('Templates', 'টেমপ্লেট')}
        description={content(
          `Pick the AI result, add the meaning, then write the reply. Switch a template off to pause it. ${used} used on your plan.`,
          `AI ফলাফল বেছে নিন, অর্থ যোগ করুন, তারপর উত্তর লিখুন। কোনো টেমপ্লেট সাময়িক থামাতে সেটি বন্ধ করুন। আপনার প্ল্যানে ${used} ব্যবহৃত।`,
        )}
        testId="auto-reply-templates"
      >
        {changeError ? (
          <MetaNotice className="rounded-xl" tone="error" kind="auto-reply-change" network={changeError.isNetwork}>
            {autoReplyErrorMessage(changeError, content, language)}
          </MetaNotice>
        ) : null}
        {templates.map((template) =>
          editing && 'id' in editing && editing.id === template.id ? (
            <TemplateForm key={template.id} workspaceId={workspaceId} template={template} onDone={() => setEditing(null)} />
          ) : (
            <TemplateCard
              key={template.id}
              template={template}
              busy={
                (remove.isPending && remove.variables === template.id) ||
                (toggleTemplate.isPending && toggleTemplate.variables.id === template.id)
              }
              onToggle={(enabled) => toggleTemplate.mutate({ id: template.id, enabled })}
              onEdit={() => setEditing(template)}
              onDelete={() => remove.mutate(template.id)}
            />
          ),
        )}
        {creating ? (
          <TemplateForm workspaceId={workspaceId} template={null} starter={editing.starter} onDone={() => setEditing(null)} />
        ) : templates.length === 0 ? (
          limit === 0 ? (
            <EmptyState
              testId="auto-reply-plan-note"
              icon={Lock}
              title={content('Let your Page answer for you', 'আপনার পেজকে নিজেই উত্তর দিতে দিন')}
              body={content(
                'Auto-replies come with every paid plan. Pick a plan to start answering common comments by themselves.',
                'প্রতিটি পেইড প্ল্যানে অটো-রিপ্লাই আছে। সাধারণ কমেন্টের উত্তর নিজে থেকে দিতে একটি প্ল্যান বেছে নিন।',
              )}
              action={
                <Button asChild className="h-10 px-5">
                  <Link to="/billing">{content('See plans', 'প্ল্যান দেখুন')}</Link>
                </Button>
              }
            />
          ) : (
            <EmptyState
              testId="auto-reply-empty"
              icon={MessageSquareReply}
              title={content('Tired of typing the same answer?', 'একই উত্তর বারবার লিখতে লিখতে ক্লান্ত?')}
              body={content(
                'Make your first template and common questions get your reply by themselves. Start from an example below or write your own.',
                'প্রথম টেমপ্লেটটি বানান, সাধারণ প্রশ্নগুলো নিজে থেকেই আপনার উত্তর পাবে। নিচের একটি উদাহরণ দিয়ে শুরু করুন বা নিজে লিখুন।',
              )}
              action={
                <Button className="h-10 px-5" onClick={() => setEditing({ starter: null })}>
                  <Plus aria-hidden />
                  {content('Create a template', 'টেমপ্লেট বানান')}
                </Button>
              }
            >
              <div className="flex w-full max-w-2xl flex-col gap-2 text-left">
                <p className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
                  <Sparkles className="size-3.5" aria-hidden />
                  {content('Or start from an example', 'অথবা একটি উদাহরণ দিয়ে শুরু করুন')}
                </p>
                <div className="grid gap-2 sm:grid-cols-3">
                  {starterTemplates(content).map((starter) => (
                    <button
                      key={starter.title}
                      type="button"
                      onClick={() => setEditing({ starter: starter.draft })}
                      className="flex flex-col gap-1 rounded-lg border border-border bg-card p-3 text-left transition-colors hover:border-primary/40 hover:bg-primary/5 focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
                    >
                      <span className="text-sm font-medium">{starter.title}</span>
                      <span className="text-xs text-muted-foreground">{categoryLabel(starter.draft.category, content)}</span>
                      <span className="line-clamp-2 text-xs text-pretty text-muted-foreground">
                        {language === 'bn' ? starter.draft.replyBn : starter.draft.replyEn}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            </EmptyState>
          )
        ) : full ? (
          <p className="px-4 pb-2 text-sm text-muted-foreground">
            {content('You’ve used every template on your plan.', 'আপনার প্ল্যানের সব টেমপ্লেট ব্যবহার হয়ে গেছে।')} {plansLink}
          </p>
        ) : null}
      </RuleSection>
    </div>
  )
}

function TemplateCard({
  template,
  busy,
  onToggle,
  onEdit,
  onDelete,
}: {
  template: AutoReplyTemplate
  busy: boolean
  onToggle: (enabled: boolean) => void
  onEdit: () => void
  onDelete: () => void
}) {
  const { content } = useLanguage()
  const name = categoryLabel(template.category, content)
  const replies = [
    { key: 'en', label: content('English reply', 'ইংরেজি উত্তর'), text: template.replyEn },
    { key: 'bn', label: content('Bangla reply', 'বাংলা উত্তর'), text: template.replyBn },
  ]
  return (
    <Card variant="inner" data-testid="auto-reply-template" data-enabled={template.enabled} className={itemClass}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Switch
            checked={template.enabled}
            disabled={busy}
            aria-label={content(`Use this ${name} template`, `এই ${name} টেমপ্লেট চালু রাখুন`)}
            onCheckedChange={onToggle}
          />
          <span className="rounded-full bg-foreground/6 px-3 py-1 text-xs font-medium">{name}</span>
          {template.enabled ? null : <span className="text-xs text-muted-foreground">{content('Off', 'বন্ধ')}</span>}
        </div>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" className="h-8 px-3" onClick={onEdit}>
            <Pencil aria-hidden />
            {content('Edit', 'এডিট')}
          </Button>
          <Button variant="outline" size="sm" className="h-8 px-3" disabled={busy} onClick={onDelete}>
            <Trash2 aria-hidden />
            {content('Delete', 'মুছুন')}
          </Button>
        </div>
      </div>
      <div className={cn('flex flex-col gap-3', !template.enabled && 'opacity-60')}>
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-xs text-muted-foreground">{content('Meaning:', 'অর্থ:')}</span>
          {template.phrases.length > 0 ? (
            template.phrases.map((phrase) => (
              <span key={phrase} className="rounded-full bg-foreground/6 px-2.5 py-0.5 text-xs">
                {phrase}
              </span>
            ))
          ) : (
            <span className="text-xs">{content('every comment with this result', 'এই ফলাফলের সব কমেন্ট')}</span>
          )}
        </div>
        <div className="grid gap-2 sm:grid-cols-2">
          {replies.map(({ key, label, text }) => (
            <div key={key} className="flex flex-col gap-1 rounded-md bg-muted px-4 py-3">
              <span className="text-xs text-muted-foreground">{label}</span>
              {text ? (
                <p className="text-sm text-pretty break-words whitespace-pre-wrap">{text}</p>
              ) : (
                <p className="text-sm text-muted-foreground">{content('Not set: the other reply is sent.', 'নেই: অন্য উত্তরটি যাবে।')}</p>
              )}
            </div>
          ))}
        </div>
      </div>
    </Card>
  )
}

interface TemplateDraft {
  category: ModerationCategory
  phrases: string[]
  replyEn: string
  replyBn: string
}

/** Ready-made examples for the empty state (the client edits them before saving). */
function starterTemplates(content: ContentFn): { title: string; draft: TemplateDraft }[] {
  return [
    {
      title: content('Price question', 'দাম জানতে চাওয়া'),
      draft: {
        category: 'SAFE_INQUIRY',
        phrases: ['dam koto', 'price koto', 'price?'],
        replyEn: 'Thanks for asking! We have sent the price to your inbox.',
        replyBn: 'জানতে চাওয়ার জন্য ধন্যবাদ! দাম আপনার ইনবক্সে পাঠানো হয়েছে।',
      },
    },
    {
      title: content('Delivery question', 'ডেলিভারি জানতে চাওয়া'),
      draft: {
        category: 'SAFE_INQUIRY',
        phrases: ['delivery', 'home delivery', 'address kothai'],
        replyEn: 'We deliver all over Bangladesh. Message our Page to order.',
        replyBn: 'আমরা সারা বাংলাদেশে ডেলিভারি দিই। অর্ডার করতে পেজে মেসেজ দিন।',
      },
    },
    {
      title: content('Scam warning', 'স্ক্যাম সতর্কতা'),
      draft: {
        category: 'SCAM_PHISHING',
        phrases: [],
        replyEn: 'Be careful: we never ask for your bKash or Nagad PIN or OTP.',
        replyBn: 'সাবধান: আমরা কখনো বিকাশ বা নগদের পিন বা OTP চাই না।',
      },
    },
  ]
}

function TemplateForm({
  workspaceId,
  template,
  starter = null,
  onDone,
}: {
  workspaceId: string
  template: AutoReplyTemplate | null
  starter?: TemplateDraft | null
  onDone: () => void
}) {
  const { content, language } = useLanguage()
  const queryClient = useQueryClient()
  const [draft, setDraft] = useState<TemplateDraft>(starter ?? {
    category: template?.category ?? 'SAFE_INQUIRY',
    phrases: template?.phrases ?? [],
    replyEn: template?.replyEn ?? '',
    replyBn: template?.replyBn ?? '',
  })
  const save = useMutation<AutoReplyTemplate, ApiError, TemplateInput>({
    mutationFn: (input) => saveTemplate(workspaceId, template?.id ?? null, input),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: autoReplyQueryKey(workspaceId) })
      onDone()
    },
  })
  const edit = (change: Partial<TemplateDraft>) => setDraft((d) => ({ ...d, ...change }))
  const ready = draft.replyEn.trim() !== '' || draft.replyBn.trim() !== ''
  const submit = () =>
    save.mutate({
      category: draft.category,
      phrases: draft.phrases,
      replyEn: draft.replyEn.trim() || null,
      replyBn: draft.replyBn.trim() || null,
    })

  const addPhrase = (raw: string): string | null => {
    const phrase = normalizePhrase(raw)
    if (!phrase) return null
    if (Array.from(phrase).length > AUTO_REPLY_PHRASE_MAX_CHARS) {
      return content(
        `Keep each meaning to ${AUTO_REPLY_PHRASE_MAX_CHARS} characters or fewer.`,
        `প্রতিটি অর্থ ${formatCount(AUTO_REPLY_PHRASE_MAX_CHARS, language)} অক্ষরের মধ্যে রাখুন।`,
      )
    }
    if (draft.phrases.includes(phrase)) return content('This is already in the list.', 'এটি আগেই তালিকায় আছে।')
    if (draft.phrases.length >= AUTO_REPLY_MAX_PHRASES) {
      return content(`You can add up to ${AUTO_REPLY_MAX_PHRASES} meanings.`, `সর্বোচ্চ ${formatCount(AUTO_REPLY_MAX_PHRASES, language)}টি অর্থ যোগ করা যায়।`)
    }
    edit({ phrases: [...draft.phrases, phrase] })
    return null
  }

  return (
    <Card variant="inner" data-testid="auto-reply-form" className={itemClass}>
      <ChoiceGroup
        legend={content('1. AI result', '১. AI ফলাফল')}
        options={MODERATION_CATEGORIES.map((value) => ({ value, label: categoryLabel(value, content) }))}
        value={draft.category}
        onChange={(category) => edit({ category })}
      />
      <div className="flex flex-col gap-2">
        <p className="text-sm font-medium">
          {content('2. Meaning', '২. অর্থ')}
          <span className="block text-xs font-normal text-pretty text-muted-foreground">
            {content(
              'Add what customers write, one at a time (e.g. “address kothai”, “home delivery”). A comment matches when it contains any of them. Leave it empty to reply to every comment with this result.',
              'কাস্টমাররা যা লেখেন তা একটি একটি করে যোগ করুন (যেমন “address kothai”, “home delivery”)। কমেন্টে এর যেকোনো একটি থাকলেই মিলবে। খালি রাখলে এই ফলাফলের সব কমেন্টে উত্তর যাবে।',
            )}
          </span>
        </p>
        <ChipEditor
          items={draft.phrases}
          listLabel={content('Meanings', 'অর্থ')}
          inputLabel={content('Add a meaning', 'অর্থ যোগ করুন')}
          placeholder={content('e.g. address kothai', 'যেমন: address kothai')}
          empty={content('Every comment with this AI result gets this reply.', 'এই AI ফলাফলের সব কমেন্ট এই উত্তর পাবে।')}
          addable
          onAdd={addPhrase}
          onRemove={(phrase) => edit({ phrases: draft.phrases.filter((p) => p !== phrase) })}
        />
      </div>
      <div className="flex flex-col gap-2">
        <p className="text-sm font-medium">
          {content('3. Reply', '৩. উত্তর')}
          <span className="block text-xs font-normal text-pretty text-muted-foreground">
            {content(
              'Fill in English, Bangla or both. English comments get the English reply, Bangla and Banglish ones the Bangla reply; if one is empty, the other is sent.',
              'ইংরেজি, বাংলা বা দুটোই লিখুন। ইংরেজি কমেন্টে ইংরেজি উত্তর, বাংলা ও বাংলিশ কমেন্টে বাংলা উত্তর যাবে; একটি খালি থাকলে অন্যটি যাবে।',
            )}
          </span>
        </p>
        <div className="grid gap-3 sm:grid-cols-2">
          <ReplyField label={content('English', 'ইংরেজি')} value={draft.replyEn} onChange={(replyEn) => edit({ replyEn })} />
          <ReplyField label={content('Bangla', 'বাংলা')} value={draft.replyBn} onChange={(replyBn) => edit({ replyBn })} />
        </div>
      </div>
      {save.isError ? (
        <MetaNotice className="rounded-xl" tone="error" kind="auto-reply-save" network={save.error.isNetwork}>
          {autoReplyErrorMessage(save.error, content, language)}
        </MetaNotice>
      ) : null}
      <div className="flex justify-end gap-2">
        <Button variant="ghost" className="h-10 px-4" disabled={save.isPending} onClick={onDone}>
          {content('Cancel', 'বাতিল')}
        </Button>
        <Button className="h-10 px-4" disabled={!ready || save.isPending} onClick={submit}>
          {content('Save template', 'টেমপ্লেট সেভ করুন')}
        </Button>
      </div>
    </Card>
  )
}

function ReplyField({ label, value, onChange }: { label: string; value: string; onChange: (value: string) => void }) {
  const { language } = useLanguage()
  const id = useId()
  return (
    <div className="flex flex-col gap-1.5">
      <Label htmlFor={id} className="text-xs text-muted-foreground">
        {label}
      </Label>
      <textarea
        id={id}
        rows={3}
        value={value}
        maxLength={AUTO_REPLY_TEXT_MAX_CHARS}
        onChange={(event) => onChange(event.target.value)}
        className="w-full rounded-xl border border-input bg-card px-3 py-2 text-sm shadow-xs outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 dark:bg-input/30"
      />
      <span className="self-end text-xs text-muted-foreground tabular-nums">
        {formatCount(value.length, language)}/{formatCount(AUTO_REPLY_TEXT_MAX_CHARS, language)}
      </span>
    </div>
  )
}
