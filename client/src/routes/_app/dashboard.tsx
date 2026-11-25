import { useQuery } from '@tanstack/react-query'
import { createFileRoute } from '@tanstack/react-router'
import { Card } from '@/components/ui/card'
import { ActivityChart, DashboardError, FlaggedChart, IntentsChart, KpiCards } from '@/components/dashboard/dashboard-charts'
import { useLanguage } from '@/hooks/use-language'
import { toApiError } from '@/lib/api'
import {
  dashboardLoadErrorMessage,
  dashboardSummaryQueryOptions,
  DEFAULT_SUMMARY_RANGE,
  rangeSearch,
  SUMMARY_RANGES,
  type SummaryRange,
  validateDashboardSearch,
} from '@/lib/dashboard-summary'

/** C4 `/dashboard` (M6-T8, D10 a): range pills, 4 KPIs, Line / Bar / Donut. */
export const Route = createFileRoute('/_app/dashboard')({
  head: () => ({ meta: [{ title: 'Dashboard | ShieldComment BD' }, { name: 'robots', content: 'noindex' }] }),
  validateSearch: validateDashboardSearch,
  component: DashboardPage,
})

function DashboardPage() {
  const { session } = Route.useRouteContext()
  const { content } = useLanguage()
  const workspaceId = session.session.activeOrganizationId

  return (
    <div className="flex flex-col gap-6">
      {workspaceId ? (
        <DashboardView workspaceId={workspaceId} />
      ) : (
        <>
          <h1 className="text-[22px] leading-7 page-title">{content('Dashboard', 'ড্যাশবোর্ড')}</h1>
          <Card className="rounded-2xl p-6 text-sm text-muted-foreground">
            {content('No workspace is selected for this account yet.', 'এই অ্যাকাউন্টে এখনো কোনো ওয়ার্কস্পেস বেছে নেওয়া হয়নি।')}
          </Card>
        </>
      )}
    </div>
  )
}

function DashboardView({ workspaceId }: { workspaceId: string }) {
  const { content } = useLanguage()
  const search = Route.useSearch()
  const navigate = Route.useNavigate()
  const range = search.range ?? DEFAULT_SUMMARY_RANGE
  const query = useQuery(dashboardSummaryQueryOptions(workspaceId, range))
  const data = query.data
  const failed = query.isError && !data

  const labels: Record<SummaryRange, string> = {
    '7d': content('7 days', '৭ দিন'),
    '30d': content('30 days', '৩০ দিন'),
    '90d': content('90 days', '৯০ দিন'),
  }

  const busy = query.isFetching && query.isPlaceholderData ? true : undefined

  return (
    <>
      <Card variant="dark" className="gap-0 rounded-2xl p-5">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <h1 className="text-[22px] leading-7 page-title">{content('Dashboard', 'ড্যাশবোর্ড')}</h1>
            <p className="mt-1 text-[15px] text-(--panel-dark-muted)">
              {content('How the AI kept your ad comments clean.', 'AI কীভাবে আপনার অ্যাডের কমেন্ট পরিষ্কার রেখেছে।')}
            </p>
          </div>
          <div role="group" aria-label={content('Date range', 'সময়সীমা')} className="panel-tile flex shrink-0 gap-1 self-start rounded-full p-1">
            {SUMMARY_RANGES.map((value) => (
              <button
                key={value}
                type="button"
                aria-pressed={value === range}
                onClick={() => void navigate({ search: rangeSearch(value) })}
                className="h-10 rounded-full px-4 text-sm font-medium whitespace-nowrap text-(--panel-dark-muted) transition-colors hover:text-white aria-pressed:bg-white/20 aria-pressed:text-white"
              >
                {labels[value]}
              </button>
            ))}
          </div>
        </div>
        {failed ? null : (
          <div className="transition-opacity aria-busy:opacity-60" aria-busy={busy}>
            <KpiCards kpis={data?.kpis} />
          </div>
        )}
      </Card>

      {failed ? (
        <DashboardError
          message={dashboardLoadErrorMessage(toApiError(query.error), content)}
          onRetry={() => void query.refetch()}
          retrying={query.isFetching}
        />
      ) : (
        <div className="flex flex-col gap-6 transition-opacity aria-busy:opacity-60" aria-busy={busy}>
          <ActivityChart data={data?.daily} />
          <div className="grid gap-6 lg:grid-cols-2">
            <FlaggedChart data={data?.flagged} />
            <IntentsChart data={data?.intents} />
          </div>
        </div>
      )}
    </>
  )
}
