import {
  ArrowRight,
  ArrowUpRight,
  Bell,
  BriefcaseBusiness,
  Check,
  ChevronDown,
  ClipboardList,
  Crown,
  FileCheck,
  Files,
  Gauge,
  Headset,
  Info,
  LayoutGrid,
  LoaderCircle,
  LogOut,
  MessageCircleMore,
  Moon,
  MousePointerClick,
  Search,
  Settings,
  Sparkles,
  Sun,
  X,
  type LucideIcon,
} from 'lucide-react'
import type { ReactNode } from 'react'
import { cn } from 'cn'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { resolveTheme, useUiStore } from '@/stores/ui-store'

/**
 * Theme preview page: the glass theme (tokens + utilities in globals.css) shown with the real ui/* components.
 * Layout and data copy the reference dashboard, so the text is English only.
 * Routes: /theme-preview (brand colours) and /glass-demo (reference colours via glass-demo.css).
 */
const NAV: { icon: LucideIcon; label: string; active?: boolean }[] = [
  { icon: LayoutGrid, label: 'Dashboard' },
  { icon: Sparkles, label: 'AI' },
  { icon: Search, label: 'Search' },
  { icon: ClipboardList, label: 'Tasks' },
  { icon: Crown, label: 'Scholarships' },
  { icon: BriefcaseBusiness, label: 'Jobs' },
  { icon: MousePointerClick, label: 'Applications', active: true },
  { icon: Gauge, label: 'Progress' },
]

const STATS: { icon: LucideIcon; label: string; value: string; unit: string }[] = [
  { icon: Files, label: 'Applications', value: '5', unit: 'Active' },
  { icon: Check, label: 'Offers', value: '2', unit: 'Received' },
  { icon: FileCheck, label: 'Action required', value: '1', unit: 'Needs attention' },
  { icon: FileCheck, label: 'Upcoming', value: '3', unit: 'Deadlines' },
]

type Status = 'success' | 'pending' | 'warning'
const STATUS: Record<Status, { label: string; icon: ReactNode }> = {
  success: {
    label: 'Offer received',
    icon: (
      <span className="grid size-3.5 place-items-center rounded-full bg-white text-success">
        <Check className="size-2.5" strokeWidth={4} />
      </span>
    ),
  },
  pending: { label: 'Under Review', icon: <LoaderCircle strokeWidth={2.5} /> },
  warning: { label: 'Awaiting decision', icon: <Info className="fill-warning-foreground text-warning" /> },
}

const ROWS: { name: string; program: string; mark: string; markClass: string; applied: string; status: Status; visa: string; cta?: boolean }[] = [
  { name: 'Imperial College London', program: 'International Relations', mark: 'I', markClass: 'bg-amber-600', applied: 'Jan 15, 2026', status: 'success', visa: 'Not Started', cta: true },
  { name: 'Stanford University', program: 'Economics, Political Science', mark: 'S', markClass: 'bg-red-700', applied: 'Jun 21, 2026', status: 'pending', visa: '-' },
  { name: 'Princeton University', program: 'Engineering and Applied Science', mark: 'P', markClass: 'bg-orange-500', applied: 'Jan 3, 2026', status: 'warning', visa: '-' },
  { name: 'Columbia University', program: 'Development Practice, Internation...', mark: 'C', markClass: 'bg-sky-600', applied: 'Jan 28, 2025', status: 'success', visa: '-', cta: true },
  { name: 'London School of Economics', program: 'MSc in Computer Science', mark: 'LSE', markClass: 'bg-red-600', applied: 'Jan 25, 2024', status: 'warning', visa: '-' },
]

const DEADLINES = [
  { date: 'Sep 18, 2026', title: 'Financial documents due', org: 'KTH Royal Institute', tint: 'to-sky-50 dark:to-sky-400/10' },
  { date: 'Sep 21, 2026', title: 'Offer acceptance deadline', org: 'Imperial College London', tint: 'to-orange-50/60 dark:to-orange-400/10' },
  { date: 'Sep 21, 2026', title: 'Visa application deadline', org: 'Technical University of Munich', tint: 'to-lime-50/60 dark:to-lime-400/10' },
]

const PRIORITIES = [
  { title: 'Prepare for your visa', sub: 'Admission confirmed for TUM', action: 'View Checklists' },
  { title: '⚠️ Financial documents missing', sub: 'KTH Royal Institute · 2 documents', action: 'Upload Documents' },
  { title: 'Complete your application', sub: 'Stanford University · 6 of 8 steps complete', action: 'Continue' },
  { title: '📅 Deadline in 5 days', sub: 'KTH Royal Institute · Sep 18', action: 'View Deadline' },
  { title: '✓ Admission confirmed', sub: 'Imperial College London · Next: Visa', action: 'Start Visa' },
]

function IconButton({ icon: Icon, label, active, dot }: { icon: LucideIcon; label: string; active?: boolean; dot?: boolean }) {
  return (
    <Button
      variant={active ? 'outline' : 'glass'}
      aria-label={label}
      aria-current={active ? 'page' : undefined}
      className={cn('relative size-12 [&_svg]:size-5!', active && 'border-transparent')}
    >
      <Icon strokeWidth={2.2} />
      {dot ? <span className="absolute top-3 right-3 size-2 rounded-full bg-destructive ring-2 ring-white/70 dark:ring-background" /> : null}
    </Button>
  )
}

/** Both icons render and CSS picks one, so the server HTML never disagrees with the stored theme. */
function ThemeToggle() {
  const toggle = () => {
    const { theme, setTheme } = useUiStore.getState()
    setTheme(resolveTheme(theme) === 'dark' ? 'light' : 'dark')
  }
  return (
    <Button variant="glass" aria-label="Toggle theme" className="size-12 [&_svg]:size-5!" onClick={toggle}>
      <Moon strokeWidth={2.2} className="dark:hidden" />
      <Sun strokeWidth={2.2} className="hidden dark:block" />
    </Button>
  )
}

export function ThemePreview() {
  return (
    <div className="mx-auto grid min-h-svh max-w-[1440px] grid-cols-[48px_minmax(0,1fr)] gap-6 p-6 xl:grid-cols-[48px_minmax(0,1fr)_334px]">
      {/* Top bar */}
      <header className="col-span-full flex h-12 items-center gap-10">
        <div className="flex items-center gap-2.5">
          <span className="h-6 w-8 -skew-y-6 rounded-md rounded-br-xl bg-(image:--cta-fill)" aria-hidden />
          <span className="text-[28px] font-medium tracking-tight">Nextstep</span>
        </div>
        <div className="relative w-full max-w-[400px]">
          <Search className="pointer-events-none absolute top-1/2 left-4 z-10 size-4.5 -translate-y-1/2 text-foreground/70" />
          <Input
            type="search"
            aria-label="Search"
            placeholder="Search anything"
            className="glass-soft h-12 border-transparent bg-transparent pr-4 pl-11 shadow-none dark:bg-transparent placeholder:text-(--glass-icon) md:text-sm"
          />
        </div>
        <div className="ml-auto flex items-center gap-3">
          <ThemeToggle />
          <IconButton icon={Bell} label="Notifications" dot />
          <IconButton icon={MessageCircleMore} label="Messages" dot />
          <Button variant="outline" className="h-12 gap-2.5 border-transparent pr-4 pl-1.5 text-[15px]">
            <Avatar className="size-9">
              <AvatarFallback className="bg-rose-300 text-xs font-semibold text-rose-950">JR</AvatarFallback>
            </Avatar>
            Jawad Rahman
            <ChevronDown strokeWidth={2.5} />
          </Button>
        </div>
      </header>

      {/* Icon rail */}
      <nav aria-label="Sections" className="flex flex-col gap-3.5">
        {NAV.map((item) => (
          <IconButton key={item.label} {...item} />
        ))}
        <div className="mt-auto flex flex-col gap-3.5 pt-10">
          <IconButton icon={Settings} label="Settings" />
          <IconButton icon={LogOut} label="Log out" />
        </div>
      </nav>

      <main className="flex min-w-0 flex-col gap-6">
        {/* Hero */}
        <Card variant="dark" className="gap-0 rounded-2xl p-5">
          <h1 className="text-[22px] leading-7 font-semibold">My Applications</h1>
          <p className="mt-1 text-[15px] text-(--panel-dark-muted)">Here’s what’s happening with your university applications.</p>
          <ul className="mt-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
            {STATS.map(({ icon: Icon, label, value, unit }) => (
              <li key={label} className="panel-tile flex h-[72px] items-center gap-3 rounded-lg px-3.5">
                <span className="grid size-10 shrink-0 place-items-center rounded-full bg-white/20">
                  <Icon className="size-4" strokeWidth={2.5} />
                </span>
                <span className="min-w-0">
                  <span className="block text-[10px] font-medium tracking-wider text-(--panel-dark-muted) uppercase">{label}</span>
                  <span className="mt-0.5 block truncate text-[11px] font-medium">
                    <span className="mr-1 text-[15px] font-semibold">{value}</span>
                    {unit}
                  </span>
                </span>
              </li>
            ))}
          </ul>
        </Card>

        {/* Table */}
        <Card className="gap-0 rounded-2xl p-2">
          <div className="flex items-center justify-between px-4 pt-3.5 pb-4">
            <h2 className="text-xl font-medium text-foreground">Recent Application Updates</h2>
            <Button variant="link" className="gap-2 px-0 text-foreground/80">
              See All <ArrowRight />
            </Button>
          </div>
          <Card variant="solid" className="gap-0 overflow-x-auto rounded-xl py-0">
            <table className="w-full min-w-[820px] table-fixed text-sm">
              <colgroup>
                <col className="w-[31.8%]" />
                <col className="w-[14%]" />
                <col className="w-[18.4%]" />
                <col className="w-[13.6%]" />
                <col className="w-[22.2%]" />
              </colgroup>
              <thead className="bg-muted text-muted-foreground">
                <tr className="h-11 text-left *:px-4 *:font-normal">
                  <th>University &amp; Program</th>
                  <th>Applied On</th>
                  <th>Admission</th>
                  <th>Visa</th>
                  <th className="text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {ROWS.map((row) => (
                  <tr key={row.name} className="h-[66px] border-t border-border *:px-4 *:not-first:border-l *:not-first:border-border">
                    <td>
                      <div className="flex items-center gap-3.5">
                        <span className={cn('grid size-8 shrink-0 place-items-center rounded-md text-[10px] font-bold text-white', row.markClass)}>
                          {row.mark}
                        </span>
                        <div className="min-w-0">
                          <div className="truncate font-medium">{row.name}</div>
                          <div className="truncate text-xs text-muted-foreground">{row.program}</div>
                        </div>
                      </div>
                    </td>
                    <td className="text-muted-foreground">{row.applied}</td>
                    <td>
                      <Badge variant={row.status}>
                        {STATUS[row.status].icon}
                        {STATUS[row.status].label}
                      </Badge>
                    </td>
                    <td className="text-muted-foreground">{row.visa}</td>
                    <td>
                      <Button variant={row.cta ? 'default' : 'outline'} className="h-10 w-full font-semibold">
                        {row.cta ? 'Start Visa Application' : 'View Application'}
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Card>
        </Card>

        {/* Deadlines */}
        <Card className="gap-0 rounded-2xl p-2">
          <h2 className="px-4 pt-3.5 pb-4 text-xl font-medium text-foreground">Upcoming Deadlines</h2>
          <ul className="grid gap-2.5 md:grid-cols-3">
            {DEADLINES.map((d) => (
              <li key={d.title}>
                <Card variant="inner" className={cn('min-h-[200px] gap-0 rounded-xl bg-linear-to-br from-card-inner from-40% p-5', d.tint)}>
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-medium text-foreground">{d.date}</span>
                    <span className="grid size-8 place-items-center rounded-md bg-foreground/6 text-foreground/80">
                      <ArrowUpRight className="size-4" strokeWidth={2.5} />
                    </span>
                  </div>
                  <h3 className="mt-6 max-w-[14ch] text-[22px] leading-8 font-medium text-foreground">{d.title}</h3>
                  <p className="mt-auto pt-3 text-[15px] text-muted-foreground">{d.org}</p>
                </Card>
              </li>
            ))}
          </ul>
        </Card>
      </main>

      {/* Right column */}
      <aside className="col-span-full flex flex-col gap-3 xl:col-span-1">
        <Card className="gap-0 rounded-2xl p-2">
          <h2 className="px-4 pt-4 pb-3 text-[15px] font-medium text-foreground">Next Priorities</h2>
          <ul className="flex flex-col gap-2.5">
            {PRIORITIES.map((p) => (
              <li key={p.title}>
                <Card variant="inner" className="items-start gap-0 rounded-xl px-4 pt-4 pb-4.5">
                  <h3 className="text-sm font-medium">{p.title}</h3>
                  <p className="mt-1 text-[11px] text-muted-foreground">{p.sub}</p>
                  <Button variant="outline" size="sm" className="mt-3.5 h-8 gap-2 px-3 text-[13px]">
                    {p.action} <ArrowRight />
                  </Button>
                </Card>
              </li>
            ))}
          </ul>
        </Card>

        <Card variant="ink" className="relative gap-0 rounded-2xl p-5">
          <Button variant="ghost" size="icon-xs" aria-label="Dismiss" className="absolute top-5 right-5 size-5 bg-white/15 text-white hover:bg-white/25 hover:text-white">
            <X strokeWidth={3} />
          </Button>
          <h2 className="flex items-center gap-3 text-lg font-medium">
            <Headset className="size-7" /> Need Support
          </h2>
          <p className="mt-4 max-w-[26ch] text-[15px] leading-5 text-(--panel-ink-muted)">Questions about your application or visa?</p>
          <Button className="mt-5 h-10 w-full gap-2 font-semibold">
            Talk to an expert <ArrowRight />
          </Button>
        </Card>
      </aside>
    </div>
  )
}
