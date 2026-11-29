import { useInfiniteQuery, useQuery, useQueryClient } from '@tanstack/react-query'
import { createFileRoute, Link } from '@tanstack/react-router'
import { ArrowUp, CheckCircle2, FilterX, FlaskConical, LoaderCircle, MessagesSquare, Search, SearchX } from 'lucide-react'
import { useState } from 'react'
import { CommentRow } from '@/components/comments/comment-row'
import { DashboardError } from '@/components/dashboard/dashboard-charts'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { EmptyState } from '@/components/ui/empty-state'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Skeleton } from '@/components/ui/skeleton'
import { useLanguage } from '@/hooks/use-language'
import { toApiError } from '@/lib/api'
import {
  activeFilters,
  COMMENT_STATUSES,
  type CommentsFeedData,
  commentsFeedQueryKey,
  commentsFeedQueryOptions,
  type CommentsFeedSearch,
  FEED_SEARCH_MAX,
  feedLoadErrorMessage,
  mergeNewComments,
  MODERATION_CATEGORIES,
  newCommentsQueryOptions,
  statusLabel,
  unseenComments,
  validateCommentsFeedSearch,
} from '@/lib/comments-feed'
import { categoryLabel, formatCount } from '@/lib/dashboard-summary'

/** C5 `/comments` (M6-T9; D1 polling, D7 every member acts, D8 "Keep visible"). */
export const Route = createFileRoute('/_app/comments')({
  head: () => ({ meta: [{ title: 'Comments | ShieldComment BD' }, { name: 'robots', content: 'noindex' }] }),
  validateSearch: validateCommentsFeedSearch,
  component: CommentsPage,
})

function CommentsPage() {
  const { session } = Route.useRouteContext()
  const { content } = useLanguage()
  const workspaceId = session.session.activeOrganizationId

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className={`text-[22px] leading-7 page-title ${titleFillClass}`}>{content('Comments', 'কমেন্ট')}</h1>
        <p className="mt-1 text-[15px] text-muted-foreground">
          {content('Every comment the AI checked, newest first.', 'AI যে কমেন্টগুলো যাচাই করেছে, নতুনগুলো আগে।')}
        </p>
      </div>
      {workspaceId ? (
        <CommentsView workspaceId={workspaceId} />
      ) : (
        <Card className="rounded-2xl p-6 text-sm text-muted-foreground">
          {content('No workspace is selected for this account yet.', 'এই অ্যাকাউন্টে এখনো কোনো ওয়ার্কস্পেস বেছে নেওয়া হয়নি।')}
        </Card>
      )}
    </div>
  )
}

// Title gradient runs top to bottom, darker at the bottom (overrides the global 135deg --title-fill on this page only).
const titleFillClass =
  '[--title-fill:linear-gradient(180deg,color-mix(in_oklch,var(--primary)_75%,var(--foreground))_0%,var(--foreground)_100%)] dark:[--title-fill:linear-gradient(180deg,color-mix(in_oklch,var(--primary)_55%,var(--foreground))_0%,var(--foreground)_45%,color-mix(in_oklch,var(--foreground)_45%,var(--background))_100%)]'

const ALL = 'all' // Radix Select rejects '' as an item value.

function FilterSelect<T extends string>({
  id,
  label,
  value,
  options,
  onChange,
}: {
  id: string
  label: string
  value: T | undefined
  options: readonly (readonly [T, string])[]
  onChange: (value: T | undefined) => void
}) {
  const { content } = useLanguage()
  return (
    <div className="flex flex-col gap-1.5">
      <Label htmlFor={id} className="px-1">
        {label}
      </Label>
      <Select value={value ?? ALL} onValueChange={(next) => onChange(next === ALL ? undefined : (next as T))}>
        <SelectTrigger id={id} className="glass-soft h-12 w-full rounded-full border-transparent bg-transparent px-5 shadow-none dark:bg-transparent">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value={ALL}>{content('All', 'সব')}</SelectItem>
          {options.map(([optionValue, optionLabel]) => (
            <SelectItem key={optionValue} value={optionValue}>
              {optionLabel}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  )
}

function CommentsView({ workspaceId }: { workspaceId: string }) {
  const { content, language } = useLanguage()
  const queryClient = useQueryClient()
  const search = Route.useSearch()
  const navigate = Route.useNavigate()
  const filters = activeFilters(search)
  const [notice, setNotice] = useState<string | null>(null)

  const feed = useInfiniteQuery(commentsFeedQueryOptions(workspaceId, filters))
  const newest = feed.data?.pages[0]?.items[0]?.createdAt
  const fresh = useQuery({ ...newCommentsQueryOptions(workspaceId, filters, newest ?? ''), enabled: newest !== undefined })
  const unseen = feed.data && fresh.data ? unseenComments(feed.data, fresh.data.items) : []
  const items = feed.data?.pages.flatMap((page) => page.items) ?? []

  const setFilter = (patch: CommentsFeedSearch) => {
    setNotice(null)
    void navigate({ search: (prev) => ({ ...prev, ...patch }) })
  }

  const showNew = () => {
    const key = commentsFeedQueryKey(workspaceId, filters)
    // More than one poll page arrived: reload from the top instead of leaving a gap.
    if (fresh.data?.nextCursor) void queryClient.resetQueries({ queryKey: key, exact: true })
    else queryClient.setQueryData<CommentsFeedData>(key, (old) => old && mergeNewComments(old, unseen))
  }

  const newCount = `${formatCount(unseen.length, language)}${fresh.data?.nextCursor ? '+' : ''}`

  return (
    <>
      <div className="flex flex-col gap-3">
        {/* lg+: one row, search on the left and the two filters on the right; smaller screens stack filters above search. */}
        <div className="flex flex-col gap-3 lg:flex-row lg:items-end">
          <div className="grid gap-3 sm:grid-cols-2 lg:w-md lg:shrink-0">
            <FilterSelect
              id="comments-status"
              label={content('Status', 'স্ট্যাটাস')}
              value={filters.status}
              options={COMMENT_STATUSES.map((status) => [status, statusLabel(status, content)] as const)}
              onChange={(status) => setFilter({ status })}
            />
            <FilterSelect
              id="comments-category"
              label={content('Category', 'ক্যাটাগরি')}
              value={filters.category}
              options={MODERATION_CATEGORIES.map((category) => [category, categoryLabel(category, content)] as const)}
              onChange={(category) => setFilter({ category })}
            />
          </div>
          <div className="lg:order-first lg:flex-1">
            <SearchForm key={filters.q ?? ''} initial={filters.q ?? ''} onSearch={(q) => setFilter({ q })} />
          </div>
        </div>
        {Object.keys(filters).length > 0 ? (
          <Button variant="ghost" className="h-10 self-start px-4" onClick={() => void navigate({ search: {} })}>
            {content('Clear filters', 'ফিল্টার মুছুন')}
          </Button>
        ) : null}
      </div>

      <p role="status" data-testid="feed-notice" className="empty:hidden">
        {notice ? (
          <span className="flex items-center gap-2 rounded-full bg-primary/10 px-4 py-2.5 text-sm text-primary">
            <CheckCircle2 className="size-4 shrink-0" aria-hidden />
            {notice}
          </span>
        ) : null}
      </p>

      {unseen.length > 0 ? (
        <Button className="h-10 self-center px-4" onClick={showNew}>
          <ArrowUp aria-hidden />
          {unseen.length === 1 && !fresh.data?.nextCursor
            ? content('1 new comment', '১টি নতুন কমেন্ট')
            : content(`${newCount} new comments`, `${newCount}টি নতুন কমেন্ট`)}
        </Button>
      ) : null}

      {feed.isError && !feed.data ? (
        <DashboardError
          title={content('Couldn’t load comments', 'কমেন্ট লোড করা যায়নি')}
          message={feedLoadErrorMessage(toApiError(feed.error), content)}
          onRetry={() => void feed.refetch()}
          retrying={feed.isFetching}
        />
      ) : (
        <Card className="gap-0 rounded-2xl p-2">
          <h2 className="px-4 pt-3.5 pb-4 text-xl font-medium">{content('Comment feed', 'কমেন্ট ফিড')}</h2>
          {feed.isPending ? (
            <div className="flex flex-col gap-2.5">
              {[0, 1, 2].map((i) => (
                <Skeleton key={i} data-testid="comment-skeleton" className="h-36 w-full rounded-xl" />
              ))}
            </div>
          ) : items.length === 0 ? (
            Object.keys(filters).length > 0 ? (
              <EmptyState
                testId="comments-empty-filtered"
                icon={SearchX}
                title={content('Nothing matches these filters', 'এই ফিল্টারে কিছু মিলল না')}
                body={content(
                  'Try another status or category, or fewer words in the search. Or clear the filters to see every comment again.',
                  'অন্য স্ট্যাটাস বা ক্যাটাগরি বেছে দেখুন, অথবা কম শব্দে খুঁজুন। কিংবা ফিল্টার মুছে আবার সব কমেন্ট দেখুন।',
                )}
                action={
                  <Button className="h-10 px-5" onClick={() => void navigate({ search: {} })}>
                    <FilterX aria-hidden />
                    {content('Clear filters', 'ফিল্টার মুছুন')}
                  </Button>
                }
              />
            ) : (
              <EmptyState
                testId="comments-empty"
                icon={MessagesSquare}
                title={content('All quiet on your Pages', 'আপনার পেজে এখন সব শান্ত')}
                body={
                  <>
                    {content(
                      'No comments yet. New ones land here the moment they arrive, already checked by the AI. Meanwhile, see how it handles a tricky comment in the Playground.',
                      'এখনো কোনো কমেন্ট আসেনি। নতুন কমেন্ট এলেই AI যাচাই করে এখানে দেখাবে। ততক্ষণে প্লেগ্রাউন্ডে দেখে নিন, কঠিন একটা কমেন্ট AI কীভাবে সামলায়।',
                    )}{' '}
                    {content('Page not connected yet?', 'পেজ এখনো কানেক্ট করেননি?')}{' '}
                    <Link to="/pages" className="font-medium text-primary underline-offset-4 hover:underline">
                      {content('Connect it in Pages', 'পেজ থেকে কানেক্ট করুন')}
                    </Link>
                  </>
                }
                action={
                  <Button asChild className="h-10 px-5">
                    <Link to="/playground">
                      <FlaskConical aria-hidden />
                      {content('Try the Playground', 'প্লেগ্রাউন্ডে চেষ্টা করুন')}
                    </Link>
                  </Button>
                }
              />
            )
          ) : (
            <div className="flex flex-col gap-2.5">
              {items.map((item) => (
                <CommentRow key={item.id} workspaceId={workspaceId} item={item} onSuccess={setNotice} />
              ))}
              {feed.hasNextPage ? (
                <Button
                  variant="outline"
                  className="my-2 h-10 self-center px-5"
                  disabled={feed.isFetchingNextPage}
                  onClick={() => void feed.fetchNextPage()}
                >
                  {feed.isFetchingNextPage ? <LoaderCircle className="animate-spin motion-reduce:animate-none" aria-hidden /> : null}
                  {content('Load more', 'আরও দেখুন')}
                </Button>
              ) : null}
            </div>
          )}
        </Card>
      )}
    </>
  )
}

function SearchForm({ initial, onSearch }: { initial: string; onSearch: (q: string | undefined) => void }) {
  const { content } = useLanguage()
  const [value, setValue] = useState(initial)
  return (
    <form
      role="search"
      className="relative"
      onSubmit={(event) => {
        event.preventDefault()
        onSearch(value.trim() || undefined)
      }}
    >
      <Search className="pointer-events-none absolute top-1/2 left-5 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
      <Input
        type="search"
        value={value}
        maxLength={FEED_SEARCH_MAX}
        onChange={(event) => setValue(event.target.value)}
        aria-label={content('Search comments', 'কমেন্ট খুঁজুন')}
        placeholder={content('Search comment text', 'কমেন্টের লেখা খুঁজুন')}
        className="glass-soft h-12 border-transparent bg-transparent pr-5 pl-12 shadow-none dark:bg-transparent"
      />
    </form>
  )
}
