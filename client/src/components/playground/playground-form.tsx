import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { FlaskConical, LoaderCircle, MessageSquareReply, ScanSearch, Sparkles } from 'lucide-react'
import { useId, useState, type FormEvent } from 'react'
import { STATUS_PILLS } from '@/components/comments/comment-row'
import { MetaNotice } from '@/components/meta/meta-notice'
import { ChoiceGroup } from '@/components/rules/rule-controls'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { EmptyState } from '@/components/ui/empty-state'
import { Skeleton } from '@/components/ui/skeleton'
import { useLanguage } from '@/hooks/use-language'
import type { ApiError } from '@/lib/api'
import type { ContentFn } from '@/lib/auth-errors'
import { type CommentPlatform, reasonText, statusLabel } from '@/lib/comments-feed'
import { categoryLabel, formatCount } from '@/lib/dashboard-summary'
import {
  decisionLine,
  PLAYGROUND_TEXT_MAX,
  playgroundErrorMessage,
  playgroundTextError,
  playgroundUsageQueryKey,
  playgroundUsageQueryOptions,
  reviewHint,
  ruleKindLabel,
  runPlaygroundTest,
  testsLeftLine,
  type PlaygroundInput,
  type PlaygroundResult,
  type PlaygroundUsage,
} from '@/lib/playground'

/** C8 form + result (M6-T11): test a comment against the workspace rules and the AI. Nothing is stored or posted. */
export function PlaygroundForm({ workspaceId }: { workspaceId: string }) {
  const { content, language } = useLanguage()
  const queryClient = useQueryClient()
  const textId = useId()
  const [text, setText] = useState('')
  const [platform, setPlatform] = useState<CommentPlatform>('FACEBOOK')
  const [textError, setTextError] = useState<string | null>(null)
  const usage = useQuery(playgroundUsageQueryOptions(workspaceId))

  const test = useMutation<PlaygroundResult, ApiError, PlaygroundInput>({
    mutationFn: (input) => runPlaygroundTest(workspaceId, input),
    onSuccess: ({ testsLeft }) => {
      queryClient.setQueryData<PlaygroundUsage>(playgroundUsageQueryKey(workspaceId), (old) =>
        old ? { ...old, testsLeft, used: Math.max(0, old.limit - testsLeft) } : old,
      )
    },
    onError: (error) => {
      if (error.status === 429) void queryClient.invalidateQueries({ queryKey: playgroundUsageQueryKey(workspaceId) })
    },
  })

  const noneLeft = usage.data?.testsLeft === 0
  const length = text.trim().length

  const tryExample = (example: string) => {
    setText(example)
    setTextError(null)
    document.getElementById(textId)?.focus()
  }

  const submit = (event: FormEvent) => {
    event.preventDefault()
    const problem = playgroundTextError(text, content)
    setTextError(problem)
    if (!problem) test.mutate({ text, platform })
  }

  return (
    <div className="grid items-start gap-6 lg:grid-cols-2">
      <Card className="gap-0 rounded-2xl p-2">
        <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2 px-4 pt-3.5 pb-4">
          <div className="flex items-center gap-2">
            <FlaskConical className="size-5 text-primary" aria-hidden />
            <h2 className="text-xl font-medium">{content('Test a comment', 'একটি কমেন্ট টেস্ট করুন')}</h2>
          </div>
          <p data-testid="tests-left" className="w-fit rounded-full glass-soft px-3 py-1 text-xs font-medium text-muted-foreground empty:hidden">
            {usage.data
              ? testsLeftLine(usage.data, content, language)
              : usage.isError
                ? content('Couldn’t check how many tests are left today.', 'আজ কতগুলো টেস্ট বাকি আছে তা দেখা যায়নি।')
                : null}
          </p>
        </div>
        <form onSubmit={submit} noValidate className="flex flex-col gap-2.5">
          <Card variant="inner" className={itemClass}>
            <div className="flex flex-col gap-1.5">
              <label htmlFor={textId} className="text-sm font-medium">
                {content('Comment', 'কমেন্ট')}
              </label>
              <textarea
                id={textId}
                rows={5}
                value={text}
                placeholder={content('e.g. bKash e 500 taka pathan, offer ache', 'যেমন: বিকাশে ৫০০ টাকা পাঠান, অফার আছে')}
                aria-invalid={textError ? true : undefined}
                aria-describedby={`${textId}-hint`}
                onChange={(event) => setText(event.target.value)}
                className="w-full rounded-xl border border-input bg-card px-3 py-2 text-sm shadow-xs outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 aria-invalid:border-destructive aria-invalid:ring-3 aria-invalid:ring-destructive/20 dark:bg-input/30"
              />
              <span id={`${textId}-hint`} className="flex justify-between gap-2 text-xs text-muted-foreground">
                <span className="text-destructive">{textError}</span>
                <span data-testid="text-count" className="tabular-nums">
                  {formatCount(length, language)}/{formatCount(PLAYGROUND_TEXT_MAX, language)}
                </span>
              </span>
            </div>
          </Card>
          <Card variant="inner" className={itemClass}>
            <ChoiceGroup<CommentPlatform>
              legend={content('Platform', 'প্ল্যাটফর্ম')}
              options={[
                { value: 'FACEBOOK', label: 'Facebook' },
                { value: 'INSTAGRAM', label: 'Instagram' },
              ]}
              value={platform}
              onChange={setPlatform}
            />
          </Card>
          {test.isError ? (
            <MetaNotice className="rounded-xl" tone="error" kind="playground-error" network={test.error.isNetwork}>
              {playgroundErrorMessage(test.error, content, language)}
            </MetaNotice>
          ) : null}
          {/* On the glass: plain text + the one primary action. */}
          <div className="flex flex-wrap items-center justify-end gap-3 py-1.5 pr-1.5 pl-4">
            <p className="mr-auto text-xs text-pretty text-muted-foreground">
              {content('Nothing is posted to Facebook or Instagram.', 'ফেসবুক বা ইনস্টাগ্রামে কিছু পোস্ট হয় না।')}
            </p>
            <Button type="submit" className="h-10 px-5" disabled={test.isPending || noneLeft} aria-busy={test.isPending || undefined}>
              {test.isPending ? <LoaderCircle className="animate-spin motion-reduce:animate-none" aria-hidden /> : <FlaskConical aria-hidden />}
              {test.isPending ? content('Testing…', 'টেস্ট হচ্ছে…') : content('Test', 'টেস্ট করুন')}
            </Button>
          </div>
        </form>
      </Card>

      <Card aria-live="polite" data-testid={test.data ? 'playground-result' : undefined} className="gap-0 rounded-2xl p-2">
        <div className="flex flex-wrap items-center justify-between gap-2 px-4 pt-3.5 pb-4">
          <div className="flex items-center gap-2">
            <ScanSearch className="size-5 text-primary" aria-hidden />
            <h2 className="text-xl font-medium">{content('Result', 'ফলাফল')}</h2>
          </div>
          {test.data ? (
            <span data-testid="result-latency" className="text-xs text-muted-foreground tabular-nums">
              {content(
                `Checked in ${formatCount(test.data.latencyMs, language)} ms`,
                `${formatCount(test.data.latencyMs, language)} মিলিসেকেন্ডে যাচাই হয়েছে`,
              )}
            </span>
          ) : null}
        </div>
        <div className="flex flex-col gap-2.5">
          {test.data ? (
            <PlaygroundVerdict result={test.data} />
          ) : test.isPending ? (
            <Card variant="inner" aria-busy="true" className={itemClass}>
              <div className="flex gap-2">
                <Skeleton className="h-6.5 w-24 rounded-full bg-foreground/8" />
                <Skeleton className="h-6.5 w-28 rounded-full bg-foreground/8" />
              </div>
              <Skeleton className="h-5 w-3/5 bg-foreground/8" />
              <Skeleton className="h-11 w-full bg-foreground/8" />
            </Card>
          ) : (
            <EmptyState
              testId="playground-empty"
              icon={ScanSearch}
              title={content('No verdict yet', 'এখনো কোনো রায় নেই')}
              body={content(
                'Paste a comment from one of your ads and press Test, or borrow a classic below. Nothing gets posted, promise.',
                'আপনার কোনো বিজ্ঞাপনের একটি কমেন্ট বসিয়ে টেস্ট চাপুন, অথবা নিচের পরিচিত কমেন্টগুলোর একটি নিন। কথা দিচ্ছি, কিছুই পোস্ট হবে না।',
              )}
            >
              <div className="flex w-full flex-col gap-2 text-left">
                <p className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
                  <Sparkles className="size-3.5" aria-hidden />
                  {content('Try one of these', 'এগুলোর একটি দিয়ে দেখুন')}
                </p>
                <div className="grid gap-2">
                  {starterComments(content).map((example) => (
                    <button
                      key={example.text}
                      type="button"
                      onClick={() => tryExample(example.text)}
                      className="flex flex-col gap-1 rounded-lg border border-border bg-card p-3 text-left transition-colors hover:border-primary/40 hover:bg-primary/5 focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
                    >
                      <span className="text-xs text-muted-foreground">{example.label}</span>
                      <span className="text-sm font-medium text-pretty wrap-anywhere">“{example.text}”</span>
                    </button>
                  ))}
                </div>
              </div>
            </EmptyState>
          )}
        </div>
      </Card>
    </div>
  )
}

/** Starter comments for the empty result: a scam, a competitor poach and a real buyer. The comment text is
 * what shoppers actually write (Banglish / Bangla), so it stays the same in both languages. */
const starterComments = (content: ContentFn) => [
  { label: content('bKash scam', 'বিকাশ স্ক্যাম'), text: 'bkash e 500 tk pathan, double pabe' },
  { label: content('Competitor poaching', 'প্রতিযোগীর কাস্টমার টানা'), text: 'একই জিনিস আমাদের পেজে ৩০০ টাকা কমে পাবেন, ইনবক্স করুন' },
  { label: content('Genuine price question', 'আসল দামের প্রশ্ন'), text: 'dam koto? M size ache?' },
]

// Item card inside a glass section (rounded-2xl + p-2 → rounded-xl).
const itemClass = 'gap-3 rounded-xl p-4 sm:p-5'
const pillClass = 'h-6.5 px-2.5 text-[11px] font-semibold'

/** The verdict as a `/comments` row would show it: status + category pills, confidence, decision, reasoning. */
function PlaygroundVerdict({ result }: { result: PlaygroundResult }) {
  const { content, language } = useLanguage()
  const { ruleMatch, classification, decision } = result
  const hint = reviewHint(decision, content)
  const pill = STATUS_PILLS[decision.status]
  const StatusIcon = pill.icon
  const reason = classification && !ruleMatch ? reasonText(classification.reasoning, classification.category, content) : null
  return (
    <>
      <Card variant="inner" data-testid={ruleMatch ? 'result-rule' : classification ? 'result-ai' : undefined} className={itemClass}>
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant={pill.variant} className={pill.className}>
            <StatusIcon aria-hidden />
            {statusLabel(decision.status, content)}
          </Badge>
          {ruleMatch ? (
            <Badge variant="outline" className={pillClass}>
              {ruleKindLabel(ruleMatch.kind, content)}
            </Badge>
          ) : classification ? (
            <>
              <Badge variant="outline" className={pillClass}>
                {categoryLabel(classification.category, content)}
              </Badge>
              <span data-testid="result-confidence" className="text-xs text-muted-foreground tabular-nums">
                {content(
                  `${formatCount(Math.round(classification.confidence * 100), language)}% confident`,
                  `${formatCount(Math.round(classification.confidence * 100), language)}% নিশ্চিত`,
                )}
              </span>
            </>
          ) : null}
        </div>

        <div data-testid="result-decision" className="flex flex-col gap-0.5">
          <p className="text-[15px] font-semibold">{decisionLine(decision, content)}</p>
          {hint ? <p className="text-xs text-muted-foreground">{hint}</p> : null}
        </div>

        {ruleMatch || reason ? (
          <details open className="rounded-md bg-muted px-4 text-sm">
            <summary className="cursor-pointer py-3 text-xs font-medium text-muted-foreground select-none">
              {content('Why this result?', 'কেন এই ফলাফল?')}
            </summary>
            <div className="flex flex-col gap-1 pb-3 text-pretty">
              {ruleMatch ? (
                <>
                  <p className="text-muted-foreground">
                    {content('Matched one of your rules (the AI was not asked):', 'আপনার একটি নিয়মের সাথে মিলেছে (AI-কে জিজ্ঞাসা করা হয়নি):')}
                  </p>
                  <p className="font-medium break-all">“{ruleMatch.value}”</p>
                </>
              ) : (
                <p>{reason}</p>
              )}
            </div>
          </details>
        ) : null}
      </Card>

      {decision.reply ? (
        <Card variant="inner" data-testid="result-reply" className={itemClass}>
          <p className="flex items-center gap-2 text-sm font-medium">
            <MessageSquareReply className="size-4 shrink-0 text-muted-foreground" aria-hidden />
            {content('Auto-reply it would post', 'যে অটো-রিপ্লাই পোস্ট হতো')}
          </p>
          <p className="rounded-md bg-muted px-4 py-3 text-sm text-pretty break-words whitespace-pre-wrap">{decision.reply.text}</p>
        </Card>
      ) : null}
    </>
  )
}
