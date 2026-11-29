import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Link } from '@tanstack/react-router'
import { Lock, MessageSquareReply, Pencil, Plus, Power, Trash2 } from 'lucide-react'
import { useId, useState } from 'react'
import { DashboardError } from '@/components/dashboard/dashboard-charts'
import { MetaNotice } from '@/components/meta/meta-notice'
import { ChipEditor, ChoiceGroup } from '@/components/rules/rule-controls'
import { itemClass, PlanNote, RuleSection, SwitchRow } from '@/components/rules/rules-form'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Skeleton } from '@/components/ui/skeleton'
import { useLanguage } from '@/hooks/use-language'
import { toApiError, type ApiError } from '@/lib/api'
import {
  AUTO_REPLY_MAX_PHRASES,
  AUTO_REPLY_MEANING_MAX_CHARS,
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

/** AR-T1 `/auto-reply`: the on/off rule + the templates (AI result + the user's meaning → reply). */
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
  const [editing, setEditing] = useState<AutoReplyTemplate | 'new' | null>(null)
  const refresh = () => queryClient.invalidateQueries({ queryKey: autoReplyQueryKey(workspaceId) })

  const toggle = useMutation<AutoReplyOverview, ApiError, boolean>({
    mutationFn: (enabled) => setAutoReplyEnabled(workspaceId, enabled),
    onSuccess: (data) => queryClient.setQueryData(autoReplyQueryKey(workspaceId), data),
  })
  const remove = useMutation<void, ApiError, string>({
    mutationFn: (id) => deleteTemplate(workspaceId, id),
    onSuccess: refresh,
  })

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
              'When the AI result and the meaning of a comment match a template, its reply is posted once.',
              'কমেন্টের AI ফলাফল ও অর্থ কোনো টেমপ্লেটের সাথে মিললে সেই উত্তরটি একবার পোস্ট হয়।',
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
        icon={MessageSquareReply}
        title={content('Templates', 'টেমপ্লেট')}
        description={content(
          `Pick the AI result, describe the meaning with a few phrases, then write the reply. ${used} used on your plan.`,
          `AI ফলাফল বেছে নিন, কয়েকটি শব্দগুচ্ছে অর্থটি লিখুন, তারপর উত্তর লিখুন। আপনার প্ল্যানে ${used} ব্যবহৃত।`,
        )}
        testId="auto-reply-templates"
      >
        {limit === 0 ? (
          <PlanNote testId="auto-reply-plan-note" className="rounded-xl">
            {content('Auto-reply templates need an active plan.', 'অটো-রিপ্লাই টেমপ্লেটের জন্য একটি চালু প্ল্যান লাগবে।')} {plansLink}
          </PlanNote>
        ) : null}
        {remove.isError ? (
          <MetaNotice className="rounded-xl" tone="error" kind="auto-reply-delete" network={remove.error.isNetwork}>
            {autoReplyErrorMessage(remove.error, content, language)}
          </MetaNotice>
        ) : null}
        {templates.map((template) =>
          editing !== 'new' && editing?.id === template.id ? (
            <TemplateForm key={template.id} workspaceId={workspaceId} template={template} onDone={() => setEditing(null)} />
          ) : (
            <TemplateCard
              key={template.id}
              template={template}
              deleting={remove.isPending && remove.variables === template.id}
              onEdit={() => setEditing(template)}
              onDelete={() => remove.mutate(template.id)}
            />
          ),
        )}
        {editing === 'new' ? (
          <TemplateForm workspaceId={workspaceId} template={null} onDone={() => setEditing(null)} />
        ) : limit > 0 ? (
          <div className="flex flex-wrap items-center justify-end gap-3 px-2 pb-2">
            {full ? (
              <span className="mr-auto text-sm text-muted-foreground">
                {content('You’ve used every template on your plan.', 'আপনার প্ল্যানের সব টেমপ্লেট ব্যবহার হয়ে গেছে।')} {plansLink}
              </span>
            ) : null}
            <Button className="h-10 px-4" disabled={full} onClick={() => setEditing('new')}>
              <Plus aria-hidden />
              {content('New template', 'নতুন টেমপ্লেট')}
            </Button>
          </div>
        ) : null}
      </RuleSection>
    </div>
  )
}

function TemplateCard({
  template,
  deleting,
  onEdit,
  onDelete,
}: {
  template: AutoReplyTemplate
  deleting: boolean
  onEdit: () => void
  onDelete: () => void
}) {
  const { content } = useLanguage()
  return (
    <Card variant="inner" data-testid="auto-reply-template" className={itemClass}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex min-w-0 flex-col gap-1">
          <span className="w-fit rounded-full bg-foreground/6 px-3 py-1 text-xs font-medium">{categoryLabel(template.category, content)}</span>
          <h3 className="text-sm font-medium">{template.meaning}</h3>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" className="h-8 px-3" onClick={onEdit}>
            <Pencil aria-hidden />
            {content('Edit', 'এডিট')}
          </Button>
          <Button variant="outline" size="sm" className="h-8 px-3" disabled={deleting} onClick={onDelete}>
            <Trash2 aria-hidden />
            {content('Delete', 'মুছুন')}
          </Button>
        </div>
      </div>
      <p className="text-xs text-muted-foreground">
        {template.phrases.length > 0
          ? `${content('Matches: ', 'মিলবে: ')}${template.phrases.map((p) => `“${p}”`).join(', ')}`
          : content('Matches every comment with this result.', 'এই ফলাফলের সব কমেন্টে মিলবে।')}
      </p>
      <p className="rounded-md bg-muted px-4 py-3 text-sm text-pretty break-words whitespace-pre-wrap">{template.replyText}</p>
    </Card>
  )
}

function TemplateForm({ workspaceId, template, onDone }: { workspaceId: string; template: AutoReplyTemplate | null; onDone: () => void }) {
  const { content, language } = useLanguage()
  const queryClient = useQueryClient()
  const meaningId = useId()
  const replyId = useId()
  const [draft, setDraft] = useState<TemplateInput>(
    template ?? { category: 'SAFE_INQUIRY', meaning: '', phrases: [], replyText: '' },
  )
  const save = useMutation<AutoReplyTemplate, ApiError, TemplateInput>({
    mutationFn: (input) => saveTemplate(workspaceId, template?.id ?? null, input),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: autoReplyQueryKey(workspaceId) })
      onDone()
    },
  })
  const edit = (change: Partial<TemplateInput>) => setDraft((d) => ({ ...d, ...change }))
  const ready = draft.meaning.trim() !== '' && draft.replyText.trim() !== ''

  const addPhrase = (raw: string): string | null => {
    const phrase = normalizePhrase(raw)
    if (!phrase) return null
    if (Array.from(phrase).length > AUTO_REPLY_PHRASE_MAX_CHARS) {
      return content(`Keep a phrase to ${AUTO_REPLY_PHRASE_MAX_CHARS} characters or fewer.`, `শব্দগুচ্ছ ${formatCount(AUTO_REPLY_PHRASE_MAX_CHARS, language)} অক্ষরের মধ্যে রাখুন।`)
    }
    if (draft.phrases.includes(phrase)) return content('This phrase is already in the list.', 'এই শব্দগুচ্ছটি আগেই তালিকায় আছে।')
    if (draft.phrases.length >= AUTO_REPLY_MAX_PHRASES) {
      return content(`You can add up to ${AUTO_REPLY_MAX_PHRASES} phrases.`, `সর্বোচ্চ ${formatCount(AUTO_REPLY_MAX_PHRASES, language)}টি শব্দগুচ্ছ যোগ করা যায়।`)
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
      <div className="flex flex-col gap-1.5">
        <Label htmlFor={meaningId}>{content('2. Meaning', '২. অর্থ')}</Label>
        <Input
          id={meaningId}
          value={draft.meaning}
          maxLength={AUTO_REPLY_MEANING_MAX_CHARS}
          placeholder={content('e.g. Asking for the shop address', 'যেমন: দোকানের ঠিকানা জানতে চাওয়া')}
          onChange={(event) => edit({ meaning: event.target.value })}
        />
      </div>
      <p className="-mb-1 text-sm font-medium">
        {content('Phrases with this meaning (optional)', 'এই অর্থের শব্দগুচ্ছ (ঐচ্ছিক)')}
        <span className="block text-xs font-normal text-pretty text-muted-foreground">
          {content(
            'A comment matches when it contains any of them. Different sentences, same meaning: add one phrase each.',
            'কমেন্টে এগুলোর যেকোনো একটি থাকলেই মিলবে। একই অর্থের ভিন্ন বাক্যের জন্য প্রতিটির একটি করে শব্দগুচ্ছ যোগ করুন।',
          )}
        </span>
      </p>
      <ChipEditor
        items={draft.phrases}
        listLabel={content('Phrases with this meaning', 'এই অর্থের শব্দগুচ্ছ')}
        inputLabel={content('Add a phrase', 'শব্দগুচ্ছ যোগ করুন')}
        placeholder={content('e.g. address kothai', 'যেমন: address kothai')}
        empty={content('No phrases: every comment with this AI result gets this reply.', 'কোনো শব্দগুচ্ছ নেই: এই AI ফলাফলের সব কমেন্ট এই উত্তর পাবে।')}
        addable
        onAdd={addPhrase}
        onRemove={(phrase) => edit({ phrases: draft.phrases.filter((p) => p !== phrase) })}
      />
      <div className="flex flex-col gap-1.5">
        <Label htmlFor={replyId}>{content('3. Reply', '৩. উত্তর')}</Label>
        <textarea
          id={replyId}
          rows={3}
          value={draft.replyText}
          maxLength={AUTO_REPLY_TEXT_MAX_CHARS}
          onChange={(event) => edit({ replyText: event.target.value })}
          className="w-full rounded-xl border border-input bg-card px-3 py-2 text-sm shadow-xs outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 dark:bg-input/30"
        />
        <span className="self-end text-xs text-muted-foreground tabular-nums">
          {formatCount(draft.replyText.length, language)}/{formatCount(AUTO_REPLY_TEXT_MAX_CHARS, language)}
        </span>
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
        <Button className="h-10 px-4" disabled={!ready || save.isPending} onClick={() => save.mutate(draft)}>
          {content('Save template', 'টেমপ্লেট সেভ করুন')}
        </Button>
      </div>
    </Card>
  )
}
