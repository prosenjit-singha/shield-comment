import { createFileRoute } from '@tanstack/react-router'
import { AutoReplyView } from '@/components/auto-reply/auto-reply-view'
import { Card } from '@/components/ui/card'
import { useLanguage } from '@/hooks/use-language'

/** AR-T1 `/auto-reply`: the auto-reply module (owner/admin; the API answers 403 to moderators). */
export const Route = createFileRoute('/_app/auto-reply')({
  head: () => ({ meta: [{ title: 'Auto reply | ShieldComment BD' }, { name: 'robots', content: 'noindex' }] }),
  component: AutoReplyPage,
})

function AutoReplyPage() {
  const { session } = Route.useRouteContext()
  const { content } = useLanguage()
  const workspaceId = session.session.activeOrganizationId

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-[22px] leading-7 page-title">{content('Auto reply', 'অটো-রিপ্লাই')}</h1>
        <p className="mt-1 text-[15px] text-pretty text-muted-foreground">
          {content('Answer common comments by themselves, with your own words.', 'সাধারণ কমেন্টের উত্তর নিজে থেকেই দিন, আপনার নিজের ভাষায়।')}
        </p>
      </div>
      {workspaceId ? (
        <AutoReplyView workspaceId={workspaceId} />
      ) : (
        <Card className="rounded-2xl p-6 text-sm text-muted-foreground">
          {content('No workspace is selected for this account yet.', 'এই অ্যাকাউন্টে এখনো কোনো ওয়ার্কস্পেস বেছে নেওয়া হয়নি।')}
        </Card>
      )}
    </div>
  )
}
