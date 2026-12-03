import { createFileRoute } from '@tanstack/react-router'
import { LandingPage } from '@/components/landing/landing-page'
import { landingFontPreloads, landingHeaders, loadLanding } from '@/lib/landing'
import { landingHead } from '@/lib/seo'

/** Bangla landing page (fixed URL for hreflang), server-rendered like `/`. */
export const Route = createFileRoute('/bn')({
  loader: ({ context }) => loadLanding(context.queryClient),
  head: ({ loaderData }) => {
    const head = landingHead('bn', loaderData?.origin ?? '', loaderData?.lowestPriceBdt ?? null)
    return { ...head, links: [...head.links, ...landingFontPreloads('bn')] }
  },
  headers: ({ loaderData }) => landingHeaders(loaderData),
  component: LandingPage,
})
