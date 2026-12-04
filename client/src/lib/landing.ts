import notoBengaliWoff2 from '@fontsource-variable/noto-sans-bengali/files/noto-sans-bengali-bengali-wght-normal.woff2?url'
import jakartaLatinWoff2 from '@fontsource-variable/plus-jakarta-sans/files/plus-jakarta-sans-latin-wght-normal.woff2?url'
import { queryOptions, type QueryClient } from '@tanstack/react-query'
import type { Language } from '@/lib/language'
import { plansQueryKey, type PublicPlan, type PublicPlansResponse } from '@/lib/plans'
import { getSiteOrigin } from '@/lib/request-context'
import { getServerPlans } from '@/server/plans'
import { apiFetch } from '@/lib/api'

/**
 * Landing pricing (M8-T12, reading 12): the server render calls the backend through `getServerPlans`
 * (`API_UPSTREAM`), the browser the same-origin `/api/plans`. Same key as `/plans`. No retries: a failed
 * server fetch renders the "See plans" fallback, the browser tries once on mount.
 */
export const landingPlansQueryOptions = queryOptions({
  queryKey: plansQueryKey,
  queryFn: (): Promise<PublicPlansResponse> =>
    typeof window === 'undefined' ? getServerPlans() : apiFetch<PublicPlansResponse>('/api/plans'),
  retry: false,
})

export interface LandingLoaderData {
  origin: string
  /** `false` = the plans fetch failed: fallback link, and the page must not be cached. */
  plansLoaded: boolean
  /** Cheapest live monthly price (৳) for the JSON-LD offer; `null` = no plans. */
  lowestPriceBdt: number | null
}

/** Shared `/` + `/bn` loader. Never throws: the page renders without pricing when the API is down. */
export async function loadLanding(queryClient: QueryClient): Promise<LandingLoaderData> {
  const plans = await queryClient.fetchQuery(landingPlansQueryOptions).catch(() => null)
  return {
    origin: getSiteOrigin(),
    plansLoaded: plans !== null,
    lowestPriceBdt: lowestMonthlyPrice(plans?.items ?? []),
  }
}

/** Cheapest live monthly price (৳) across the plans; `null` = no plans. */
export function lowestMonthlyPrice(plans: readonly PublicPlan[]): number | null {
  return plans.length > 0 ? Math.min(...plans.map((plan) => plan.monthly.perMonthBdt)) : null
}

/** The plan the landing's trial CTAs promote: the highlighted plan if it has a trial, else the first plan with one. */
export function trialPlan(plans: readonly PublicPlan[]): PublicPlan | null {
  return plans.find((plan) => plan.highlighted && plan.trial) ?? plans.find((plan) => plan.trial) ?? null
}

/** The agency line's plan: the most connected Pages among plans with white-label reports; `null` = none. */
export function agencyPlan(plans: readonly PublicPlan[]): PublicPlan | null {
  return plans.filter((plan) => plan.features.whiteLabelReports).reduce<PublicPlan | null>(
    (best, plan) => (best === null || plan.limits.connectedPages > best.limits.connectedPages ? plan : best),
    null,
  )
}

/** Response headers for the landing HTML: a page rendered without prices is never cached. */
export function landingHeaders(data: LandingLoaderData | undefined): Record<string, string> | undefined {
  return data?.plansLoaded === false ? { 'Cache-Control': 'no-store' } : undefined
}

/**
 * Font preloads for the landing `<head>` (spec §4 step 5): the Plus Jakarta Sans latin face on both pages, plus
 * the Noto Sans Bengali bengali subset on `/bn`. Same hashed files as the `@font-face` rules in globals.css.
 */
export function landingFontPreloads(language: Language) {
  const files = language === 'bn' ? [jakartaLatinWoff2, notoBengaliWoff2] : [jakartaLatinWoff2]
  return files.map((href) => ({ rel: 'preload', as: 'font', type: 'font/woff2', href, crossOrigin: 'anonymous' as const }))
}

/** ROAS calculator assumptions (client.md §3.5): ad sales = spend × ROAS, a share lost to bad comments. */
export const ROAS_ASSUMED = 3
export const AD_SPEND = { min: 10_000, max: 500_000, step: 5_000, initial: 50_000 } as const
export const LOST_PERCENT = { min: 1, max: 30, step: 1, initial: 8 } as const

/** Comments a month of ads draws per ৳1,000 of spend (shown in the calculator footnote as an assumption). */
export const COMMENTS_PER_1K_BDT = 100

/** Estimated monthly comments for a monthly ad spend (৳). */
export const estimatedComments = (spendBdt: number): number => Math.round((spendBdt / 1000) * COMMENTS_PER_1K_BDT)

/** Share (0–1) of those comments a plan's monthly comment allowance can check. */
export const planCoverage = (monthlyComments: number, spendBdt: number): number =>
  Math.min(1, monthlyComments / Math.max(1, estimatedComments(spendBdt)))

/**
 * Monthly ad sales protected for a monthly ad spend (৳), the share of sales lost to bad comments (%) and the share of
 * comments the plan covers (1 = all, the default when no plan is picked), rounded.
 */
export const protectedSales = (spendBdt: number, lostPercent: number, coverage = 1): number =>
  Math.round((spendBdt * ROAS_ASSUMED * lostPercent * coverage) / 100)
