import { CountingNumber } from '@animate-ui/react/primitives/texts/counting-number'
import type { LucideIcon } from 'lucide-react'
import { Banknote, Building2, LifeBuoy, ScanSearch } from 'lucide-react'
import { Skeleton } from '@/components/ui/skeleton'
import { type DashboardKpis, formatCount } from '@/lib/admin-dashboard'

interface KpiSpec {
  key: keyof DashboardKpis
  label: string
  /** Visible label when `label` is too long for the tile; `label` stays the accessible name. */
  short?: string
  icon: LucideIcon
  currency?: boolean
  /** Caption under the number; zero = an honest "nothing yet" line. */
  caption: (value: number, newClients: number) => string
}

const KPIS: KpiSpec[] = [
  {
    key: 'activeClients',
    label: 'Active clients',
    icon: Building2,
    caption: (_, added) => (added > 0 ? `+${formatCount(added)} new in this range` : 'No new clients in this range'),
  },
  {
    key: 'mrrBdt',
    label: 'Monthly recurring revenue',
    short: 'Monthly revenue',
    icon: Banknote,
    currency: true,
    caption: (v) => (v > 0 ? 'Current MRR in taka' : 'No paid plans yet'),
  },
  {
    key: 'commentsScanned',
    label: 'Comments scanned',
    icon: ScanSearch,
    caption: (v) => (v > 0 ? 'In this range' : 'None scanned in this range'),
  },
  {
    key: 'openTickets',
    label: 'Open tickets',
    icon: LifeBuoy,
    caption: (v) => (v > 0 ? 'Waiting on support' : 'Support inbox is clear'),
  },
]

/**
 * The four KPIs as frosted tiles in a dark hero panel (client `panel-dark` pattern).
 * Panel `rounded-3xl` (38px) with `p-5` (20px) → tiles `rounded-2xl` (18px). `kpis` undefined = skeletons in the same slots.
 */
export function KpiCards({ kpis, newClients }: { kpis: DashboardKpis | undefined; newClients: number }) {
  return (
    <div className="panel-dark grid gap-3 rounded-3xl p-5 sm:grid-cols-2 lg:grid-cols-4">
      {KPIS.map(({ key, label, short, icon: Icon, currency, caption }) => (
        <section key={key} aria-label={label} className="panel-tile flex min-w-0 flex-col gap-4 rounded-2xl p-4">
          <div className="flex min-w-0 items-center gap-2.5">
            <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-white/12 text-white inset-ring inset-ring-white/15">
              <Icon className="size-4" aria-hidden />
            </span>
            <h2 className="truncate text-[10px] font-semibold tracking-[0.12em] text-(--panel-dark-muted) uppercase">
              {short ?? label}
            </h2>
          </div>
          {kpis ? (
            <div className="flex min-w-0 flex-col gap-1">
              <p className="truncate text-3xl font-semibold tracking-tight text-white tabular-nums">
                {currency && <span className="mr-0.5">৳</span>}
                <CountingNumber number={kpis[key]} thousandSeparator="," data-testid={`kpi-${key}`} />
              </p>
              <p className="truncate text-xs text-(--panel-dark-muted)">{caption(kpis[key], newClients)}</p>
            </div>
          ) : (
            <div aria-hidden className="flex flex-col gap-2.5 py-1">
              <Skeleton className="h-8 w-28 rounded-full bg-white/15 dark:bg-white/15" />
              <Skeleton className="h-3 w-36 rounded-full bg-white/15 dark:bg-white/15" />
            </div>
          )}
        </section>
      ))}
    </div>
  )
}
