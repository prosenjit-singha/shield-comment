import { createFileRoute, Link, Outlet } from '@tanstack/react-router'
import { useLanguage } from '@/hooks/use-language'

/** `/settings` layout (M7-T11, D16 a): Team (C11) and Alerts (C12) as route tabs. */
export const Route = createFileRoute('/_app/settings')({
  head: () => ({ meta: [{ title: 'Settings | ShieldComment BD' }, { name: 'robots', content: 'noindex' }] }),
  component: SettingsLayout,
})

const TABS = [
  { to: '/settings/team', en: 'Team', bn: 'টিম' },
  { to: '/settings/alerts', en: 'Alerts', bn: 'অ্যালার্ট' },
] as const

function SettingsLayout() {
  const { content } = useLanguage()
  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-[22px] leading-7 page-title">{content('Settings', 'সেটিংস')}</h1>
        <p className="mt-1 text-[15px] text-muted-foreground">
          {content('Manage your team and how you get scam alerts.', 'আপনার টিম এবং স্ক্যাম অ্যালার্ট কীভাবে পাবেন তা ঠিক করুন।')}
        </p>
      </div>
      {/* Same rail as the comments filters: a glass-soft track, the active tab is an opaque card pill. */}
      <nav aria-label={content('Settings', 'সেটিংস')} className="glass-soft flex w-fit max-w-full gap-1 overflow-x-auto rounded-full p-1 [scrollbar-width:none]">
        {TABS.map(({ to, en, bn }) => (
          <Link
            key={to}
            to={to}
            className="flex h-10 shrink-0 items-center rounded-full px-4 text-sm font-medium whitespace-nowrap text-muted-foreground transition-colors hover:text-foreground data-[status=active]:bg-card data-[status=active]:text-foreground data-[status=active]:shadow-xs dark:data-[status=active]:inset-shadow-[0_1px_0_0_var(--glass-soft-top)]"
          >
            {content(en, bn)}
          </Link>
        ))}
      </nav>
      <Outlet />
    </div>
  )
}
