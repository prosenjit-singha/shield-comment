import { Link, useLocation } from '@tanstack/react-router'
import {
  ChartLine,
  CreditCard,
  Ellipsis,
  FlaskConical,
  LayoutDashboard,
  LifeBuoy,
  ListChecks,
  MessageSquareReply,
  MessagesSquare,
  PanelLeftClose,
  PanelLeftOpen,
  PanelsTopLeft,
  Settings,
  type LucideIcon,
} from 'lucide-react'
import { cn } from 'cn'
import { Button } from '@/components/ui/button'
import { Sheet, SheetClose, SheetContent, SheetDescription, SheetHeader, SheetTitle, SheetTrigger } from '@/components/ui/sheet'
import type { ContentFn } from '@/lib/auth-errors'
import { useLanguage } from '@/hooks/use-language'
import { useUiStore } from '@/stores/ui-store'

/**
 * `_app` navigation (M6-T8, D16 c): a sidebar from `md` up, a fixed bottom bar below it. Both are in
 * the DOM and CSS picks one (no JS breakpoint, no flash of the wrong one).
 * The sidebar is a glass card of 48px rows (active = opaque pill); a separate glass card under it holds the button that
 * expands it to icon + label rows (`sidebarCollapsed` in the UI store, persisted).
 * Order: Dashboard, Comments, Pages, Rules, Playground, Analytics, Billing (M8-T10, plans included), Support, Settings (M7-T11, D16 a).
 * The bottom bar shows `BOTTOM_BAR` + a "More" sheet with the rest. Only routes that exist are listed
 * (a `<Link>` to a missing route breaks the router types). Settings links `/settings` (→ `/settings/team`)
 * so it stays active on every settings tab.
 */
interface NavItem {
  to: '/dashboard' | '/comments' | '/pages' | '/rules' | '/auto-reply' | '/playground' | '/analytics' | '/billing' | '/support' | '/settings'
  icon: LucideIcon
  label: (content: ContentFn) => string
}

const NAV_ITEMS: NavItem[] = [
  { to: '/dashboard', icon: LayoutDashboard, label: (c) => c('Dashboard', 'ড্যাশবোর্ড') },
  { to: '/comments', icon: MessagesSquare, label: (c) => c('Comments', 'কমেন্ট') },
  { to: '/pages', icon: PanelsTopLeft, label: (c) => c('Pages', 'পেজ') },
  { to: '/rules', icon: ListChecks, label: (c) => c('Rules', 'নিয়ম') },
  { to: '/auto-reply', icon: MessageSquareReply, label: (c) => c('Auto reply', 'অটো-রিপ্লাই') },
  { to: '/playground', icon: FlaskConical, label: (c) => c('Playground', 'প্লেগ্রাউন্ড') },
  { to: '/analytics', icon: ChartLine, label: (c) => c('Analytics', 'অ্যানালিটিক্স') },
  { to: '/billing', icon: CreditCard, label: (c) => c('Billing', 'বিলিং') },
  { to: '/support', icon: LifeBuoy, label: (c) => c('Support', 'সাপোর্ট') },
  { to: '/settings', icon: Settings, label: (c) => c('Settings', 'সেটিংস') },
]

const BOTTOM_BAR: NavItem['to'][] = ['/dashboard', '/comments', '/rules', '/analytics']
const MORE_ITEMS = NAV_ITEMS.filter((item) => !BOTTOM_BAR.includes(item.to))

const isActive = (pathname: string, to: string) => pathname === to || pathname.startsWith(`${to}/`)

export function AppSidebar() {
  const { content } = useLanguage()
  const pathname = useLocation({ select: (location) => location.pathname })
  const collapsed = useUiStore((s) => s.sidebarCollapsed)
  const toggleSidebar = useUiStore((s) => s.toggleSidebar)
  // Rows keep one layout in both states (icon pinned left); the nav's width transition and the row's clip do the animation.
  const row = 'h-12 w-full min-w-0 justify-start gap-3 overflow-hidden px-[13px] text-sm [&_svg]:size-5!'
  const text = cn('truncate transition-opacity duration-200', collapsed && 'opacity-0')
  const ToggleIcon = collapsed ? PanelLeftOpen : PanelLeftClose
  const toggleLabel = collapsed ? content('Expand menu', 'মেনু বড় করুন') : content('Collapse menu', 'মেনু ছোট করুন')

  return (
    <div
      data-testid="app-sidebar"
      className={cn(
        'sticky top-6 hidden shrink-0 flex-col gap-2 self-start transition-[width] duration-300 ease-out motion-reduce:transition-none md:flex',
        collapsed ? 'w-16' : 'w-56',
      )}
    >
      <nav aria-label={content('Main', 'প্রধান মেনু')} className="glass flex flex-col gap-1.5 rounded-[2rem] p-2">
        {NAV_ITEMS.map(({ to, icon: Icon, label }) => {
          const active = isActive(pathname, to)
          return (
            <Button
              key={to}
              asChild
              variant={active ? 'outline' : 'ghost'}
              className={cn(
                row,
                active
                  ? 'border-transparent shadow-[0_0_0_1px_color-mix(in_oklch,var(--primary)_35%,transparent),0_8px_24px_-6px_color-mix(in_oklch,var(--primary)_60%,transparent)] [&_svg]:text-primary'
                  : 'text-(--glass-icon)',
              )}
            >
              {/* ponytail: native title as the rail tooltip; swap for ui/tooltip if the delay bothers anyone */}
              <Link to={to} activeOptions={{ includeSearch: false }} title={collapsed ? label(content) : undefined}>
                <Icon strokeWidth={2.2} aria-hidden />
                <span className={text}>{label(content)}</span>
              </Link>
            </Button>
          )
        })}
      </nav>
      {/* Its own glass card under the nav card; same row layout, so it widens and narrows with it. */}
      <div className="glass rounded-[2rem] p-2">
        <Button
          variant="ghost"
          className={cn(row, 'text-(--glass-icon)')}
          aria-expanded={!collapsed}
          aria-label={toggleLabel}
          title={collapsed ? toggleLabel : undefined}
          onClick={toggleSidebar}
        >
          <ToggleIcon strokeWidth={2.2} aria-hidden />
          <span aria-hidden className={text}>
            {content('Collapse', 'ছোট করুন')}
          </span>
        </Button>
      </div>
    </div>
  )
}

export function AppBottomBar() {
  const { content } = useLanguage()
  const pathname = useLocation({ select: (location) => location.pathname })
  const moreActive = MORE_ITEMS.some(({ to }) => isActive(pathname, to))
  const itemClass =
    'flex h-12 min-w-0 flex-1 flex-col items-center justify-center gap-0.5 rounded-full px-0.5 text-[0.65rem] font-medium text-muted-foreground transition-colors data-[status=active]:bg-card data-[status=active]:text-foreground data-[status=active]:shadow-xs'

  return (
    <nav
      aria-label={content('Main', 'প্রধান মেনু')}
      data-testid="app-bottom-bar"
      className="fixed inset-x-0 bottom-0 z-40 px-3 pb-[max(env(safe-area-inset-bottom),0.75rem)] md:hidden"
    >
      {/* Floats over scrolling content, so it is denser than section glass: page colour at 70% under a strong blur. */}
      <div className="mx-auto flex max-w-md items-stretch justify-around rounded-full bg-background/70 p-1.5 shadow-[0_10px_30px_-18px_var(--glass-shade)] inset-ring inset-ring-(--glass-edge) inset-shadow-[0_1px_0_0_var(--glass-edge-top)] backdrop-blur-xl">
        {NAV_ITEMS.filter(({ to }) => BOTTOM_BAR.includes(to)).map(({ to, icon: Icon, label }) => (
          <Link key={to} to={to} activeOptions={{ includeSearch: false }} className={itemClass}>
            <Icon className="size-5 shrink-0" aria-hidden />
            <span className="max-w-full truncate">{label(content)}</span>
          </Link>
        ))}
        <Sheet>
          <SheetTrigger className={itemClass} data-status={moreActive ? 'active' : undefined}>
            <Ellipsis className="size-5 shrink-0" aria-hidden />
            <span className="max-w-full truncate">{content('More', 'আরও')}</span>
          </SheetTrigger>
          <SheetContent side="bottom" from="bottom" className="rounded-t-3xl pb-[env(safe-area-inset-bottom)]">
            <SheetHeader>
              <SheetTitle>{content('More', 'আরও')}</SheetTitle>
              <SheetDescription className="sr-only">{content('Other pages', 'অন্যান্য পেজ')}</SheetDescription>
            </SheetHeader>
            <nav aria-label={content('More pages', 'আরও পেজ')} className="flex flex-col gap-1 px-2 pb-4">
              {MORE_ITEMS.map(({ to, icon: Icon, label }) => (
                <SheetClose key={to} asChild>
                  <Link
                    to={to}
                    activeOptions={{ includeSearch: false }}
                    className="flex h-12 items-center gap-3 rounded-full px-4 text-sm font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground data-[status=active]:bg-muted data-[status=active]:text-foreground"
                  >
                    <Icon className="size-5 shrink-0" aria-hidden />
                    {label(content)}
                  </Link>
                </SheetClose>
              ))}
            </nav>
          </SheetContent>
        </Sheet>
      </div>
    </nav>
  )
}
