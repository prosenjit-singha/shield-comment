import { queryOptions } from '@tanstack/react-query'
import { apiFetch } from '@/lib/api'

/**
 * A7 plan settings (M2-T11 API, M2-T12 screen). Mirrors the backend's `src/admin/dto/plans.dto.ts`
 * and the limits in `src/db/schema/plans.ts`.
 *
 * - `GET /api/admin/settings/plans` → `{ items }` ordered by `sortOrder` (any query param → 400).
 * - `PATCH /api/admin/settings/plans/:planId` (one plan per request, partial body) → `{ plan }`.
 *   400 = invalid / unknown field / nothing to update / yearly per-month > monthly price;
 *   404 = unknown plan. PR-T5: the editor sends the PR-T4 fields only (prices, badge +
 *   description en/bn, highlight); offers and trials are promotions.
 *
 * The GET lists **active** plans only: the deactivated `free` row (PW-D7) never shows up.
 */
/**
 * `monthlyComments` (PW-D1) = comments per month, each comment counts 1; it replaced the M5-T11
 * `monthlyAiCredits` (old audit rows still carry that name, see `admin-plan-audit.ts`).
 * `workspaces` (PW-D10) = workspaces a client account may own. `autoReplyTemplates` (AR-T1) = templates per
 * workspace (was a feature flag).
 */
export const PLAN_LIMIT_KEYS = ['connectedPages', 'monthlyComments', 'teamSeats', 'workspaces', 'autoReplyTemplates'] as const
export type PlanLimitKey = (typeof PLAN_LIMIT_KEYS)[number]

export const PLAN_FEATURE_KEYS = [
  'banglaAiFilter',
  'autoHideScams',
  'customBlocklist',
  'messengerAlerts',
  'whiteLabelReports',
  'prioritySupportApi',
  'aiContextCommentOnly',
  'aiContextPageName',
  'aiContextPostCaption',
] as const
export type PlanFeatureKey = (typeof PLAN_FEATURE_KEYS)[number]

/** The client's "AI analysis" levels a plan offers (D8); the editor shows them as their own group. */
export const AI_CONTEXT_FEATURE_KEYS = ['aiContextCommentOnly', 'aiContextPageName', 'aiContextPostCaption'] as const
export const isAiContextFeature = (key: PlanFeatureKey) => (AI_CONTEXT_FEATURE_KEYS as readonly string[]).includes(key)

export interface PlanFeatureConfig {
  limits: Record<PlanLimitKey, number>
  features: Record<PlanFeatureKey, boolean>
}

export interface AdminPlan {
  id: string
  slug: string
  name: string
  sortOrder: number
  isActive: boolean
  /** Monthly list price, whole BDT (৳). */
  monthlyPriceBdt: number
  /** Per-month list price when billed yearly (charged × 12), ≤ the monthly price; `null` = no yearly option. */
  yearlyMonthlyPriceBdt: number | null
  /** Card badge en / bn (1–24 chars, PR-D8/D17); `null` = none. bn falls back to en on the client. */
  badgeEn: string | null
  badgeBn: string | null
  /** Card description en / bn (1–160 chars); `null` = none. */
  descriptionEn: string | null
  descriptionBn: string | null
  /** The one highlighted plan (PR-D9). */
  isHighlighted: boolean
  /** Always complete: every limit and feature key is present. */
  featureConfig: PlanFeatureConfig
  createdAt: string
  updatedAt: string
}

export interface AdminPlansResponse {
  items: AdminPlan[]
}

export interface AdminPlanUpdateResponse {
  plan: AdminPlan
}

/** `PATCH` body (backend `UpdatePlanDto`): every key optional, at least one sent. `null` clears a nullable field. */
export interface UpdatePlanBody {
  monthlyPriceBdt?: number
  yearlyMonthlyPriceBdt?: number | null
  badgeEn?: string | null
  badgeBn?: string | null
  descriptionEn?: string | null
  descriptionBn?: string | null
  /** `true` makes this the one highlighted plan: the backend clears the others. */
  isHighlighted?: boolean
  featureConfig?: {
    limits?: Partial<Record<PlanLimitKey, number>>
    features?: Partial<Record<PlanFeatureKey, boolean>>
  }
}

export const PLAN_PRICE_MAX_BDT = 1_000_000
export const PLAN_BADGE_MAX = 24
export const PLAN_DESCRIPTION_MAX = 160
export const PLAN_TEXT_KEYS = ['badgeEn', 'badgeBn', 'descriptionEn', 'descriptionBn'] as const
export type PlanTextKey = (typeof PLAN_TEXT_KEYS)[number]
export const planTextMax: Record<PlanTextKey, number> = {
  badgeEn: PLAN_BADGE_MAX,
  badgeBn: PLAN_BADGE_MAX,
  descriptionEn: PLAN_DESCRIPTION_MAX,
  descriptionBn: PLAN_DESCRIPTION_MAX,
}
export const PLAN_LIMIT_MAX: Record<PlanLimitKey, number> = {
  connectedPages: 1_000,
  monthlyComments: 10_000_000,
  teamSeats: 1_000,
  workspaces: 1_000,
  autoReplyTemplates: 1_000,
}

/** Row labels of the `docs/design/client.md` §7 pricing matrix (rows 1–3 and 4–10) + workspaces. */
export const planLimitLabels: Record<PlanLimitKey, string> = {
  connectedPages: 'Connected FB & IG Pages',
  monthlyComments: 'Monthly comments',
  teamSeats: 'Team / Moderator Seats',
  workspaces: 'Workspaces',
  autoReplyTemplates: 'Auto-Reply Templates',
}

export const planFeatureLabels: Record<PlanFeatureKey, string> = {
  banglaAiFilter: 'Bangla/Banglish/EN AI Filter',
  autoHideScams: 'Auto-Hide Scam & Poaching Links',
  customBlocklist: 'Custom Keyword & BD Phone Blocklist',
  messengerAlerts: 'WhatsApp & Telegram Alerts',
  whiteLabelReports: 'White-Label CSV/PDF Agency Reports',
  prioritySupportApi: 'Priority Support & API Webhook Access',
  aiContextCommentOnly: 'AI Analysis: Comment Only',
  aiContextPageName: 'AI Analysis: + Page Name',
  aiContextPostCaption: 'AI Analysis: + Post Caption',
}

// ---------------------------------------------------------------------------------------------
// Queries

export const adminPlansKey = ['admin', 'plans'] as const
export const plansListKey = [...adminPlansKey, 'list'] as const

export function plansQueryOptions() {
  return queryOptions({
    queryKey: plansListKey,
    queryFn: ({ signal }) => apiFetch<AdminPlansResponse>('/admin/settings/plans', { signal }),
  })
}

export function updatePlan({ id, body }: { id: string; body: UpdatePlanBody }) {
  return apiFetch<AdminPlanUpdateResponse>(`/admin/settings/plans/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    body: JSON.stringify(body),
  })
}

/** Puts the saved plan into the cached list (same position) so the card shows it at once. */
export function replacePlanInList(list: AdminPlansResponse | undefined, plan: AdminPlan) {
  if (!list) return list
  return { ...list, items: list.items.map((item) => (item.id === plan.id ? plan : item)) }
}

// ---------------------------------------------------------------------------------------------
// Editor draft: inputs hold strings so a half-typed value can be shown and validated.

export interface PlanDraft {
  monthlyPriceBdt: string
  /** Empty = no yearly option. */
  yearlyMonthlyPriceBdt: string
  /** Card text; empty (after trimming) = none (`null`). */
  badgeEn: string
  badgeBn: string
  descriptionEn: string
  descriptionBn: string
  isHighlighted: boolean
  limits: Record<PlanLimitKey, string>
  features: Record<PlanFeatureKey, boolean>
}

export function draftFromPlan(plan: AdminPlan): PlanDraft {
  const { limits, features } = plan.featureConfig
  return {
    monthlyPriceBdt: String(plan.monthlyPriceBdt),
    yearlyMonthlyPriceBdt: plan.yearlyMonthlyPriceBdt === null ? '' : String(plan.yearlyMonthlyPriceBdt),
    badgeEn: plan.badgeEn ?? '',
    badgeBn: plan.badgeBn ?? '',
    descriptionEn: plan.descriptionEn ?? '',
    descriptionBn: plan.descriptionBn ?? '',
    isHighlighted: plan.isHighlighted,
    limits: Object.fromEntries(PLAN_LIMIT_KEYS.map((key) => [key, String(limits[key])])) as Record<
      PlanLimitKey,
      string
    >,
    features: { ...features },
  }
}

/** Digits only (surrounding spaces allowed): `"1499"` → 1499; `""`, `"1.5"`, `"-1"`, `"1e3"` → null. */
export function parseWholeNumber(value: string): number | null {
  const trimmed = value.trim()
  if (!/^\d+$/.test(trimmed)) return null
  const n = Number(trimmed)
  return Number.isSafeInteger(n) ? n : null
}

/** Trimmed text, blank → `null` (what the backend stores). */
export function textOrNull(value: string): string | null {
  const trimmed = value.trim()
  return trimmed === '' ? null : trimmed
}

export interface PlanDraftErrors extends Partial<Record<PlanTextKey, string>> {
  monthlyPriceBdt?: string
  yearlyMonthlyPriceBdt?: string
  limits: Partial<Record<PlanLimitKey, string>>
}

function wholeNumberError(value: string, max: number, what: string): string | undefined {
  if (value.trim() === '') return `Enter ${what}.`
  const n = parseWholeNumber(value)
  if (n === null) return 'Use a whole number (digits only).'
  if (n > max) return `Must be ${formatCount(max)} or less.`
  return undefined
}

/** Same rules as the backend's `UpdatePlanDto` + `yearlyPriceError` (yearly per month ≤ monthly price). */
export function validatePlanDraft(draft: PlanDraft): PlanDraftErrors {
  const errors: PlanDraftErrors = { limits: {} }
  const monthlyError = wholeNumberError(draft.monthlyPriceBdt, PLAN_PRICE_MAX_BDT, 'a price')
  if (monthlyError) errors.monthlyPriceBdt = monthlyError

  if (draft.yearlyMonthlyPriceBdt.trim() !== '') {
    const yearly = wholeNumberError(draft.yearlyMonthlyPriceBdt, PLAN_PRICE_MAX_BDT, 'a price')
    const monthly = monthlyError ? null : parseWholeNumber(draft.monthlyPriceBdt)
    if (yearly) {
      errors.yearlyMonthlyPriceBdt = yearly
    } else if (monthly !== null && (parseWholeNumber(draft.yearlyMonthlyPriceBdt) as number) > monthly) {
      errors.yearlyMonthlyPriceBdt = `Can't be more than the monthly price (${formatPlanPrice(monthly)}).`
    }
  }

  for (const key of PLAN_TEXT_KEYS) {
    if (draft[key].trim().length > planTextMax[key]) errors[key] = `Up to ${planTextMax[key]} characters.`
  }

  for (const key of PLAN_LIMIT_KEYS) {
    const error = wholeNumberError(draft.limits[key], PLAN_LIMIT_MAX[key], 'a limit')
    if (error) errors.limits[key] = error
  }
  return errors
}

export function hasDraftErrors(errors: PlanDraftErrors): boolean {
  return (
    errors.monthlyPriceBdt !== undefined ||
    errors.yearlyMonthlyPriceBdt !== undefined ||
    PLAN_TEXT_KEYS.some((key) => errors[key] !== undefined) ||
    Object.keys(errors.limits).length > 0
  )
}

/**
 * Minimal `PATCH` body: only what differs from the stored plan. Call it on a valid draft
 * (`hasDraftErrors` false); an empty object means nothing changed.
 */
export function planPatch(plan: AdminPlan, draft: PlanDraft): UpdatePlanBody {
  const body: UpdatePlanBody = {}
  const monthly = parseWholeNumber(draft.monthlyPriceBdt)
  if (monthly !== null && monthly !== plan.monthlyPriceBdt) body.monthlyPriceBdt = monthly

  const yearly = draft.yearlyMonthlyPriceBdt.trim() === '' ? null : parseWholeNumber(draft.yearlyMonthlyPriceBdt)
  if (yearly !== plan.yearlyMonthlyPriceBdt) body.yearlyMonthlyPriceBdt = yearly

  for (const key of PLAN_TEXT_KEYS) {
    const text = textOrNull(draft[key])
    if (text !== plan[key]) body[key] = text
  }
  if (draft.isHighlighted !== plan.isHighlighted) body.isHighlighted = draft.isHighlighted

  const limits: Partial<Record<PlanLimitKey, number>> = {}
  for (const key of PLAN_LIMIT_KEYS) {
    const value = parseWholeNumber(draft.limits[key])
    if (value !== null && value !== plan.featureConfig.limits[key]) limits[key] = value
  }
  const features: Partial<Record<PlanFeatureKey, boolean>> = {}
  for (const key of PLAN_FEATURE_KEYS) {
    if (draft.features[key] !== plan.featureConfig.features[key]) features[key] = draft.features[key]
  }
  if (Object.keys(limits).length > 0 || Object.keys(features).length > 0) {
    body.featureConfig = {}
    if (Object.keys(limits).length > 0) body.featureConfig.limits = limits
    if (Object.keys(features).length > 0) body.featureConfig.features = features
  }
  return body
}

/**
 * Unsaved changes? An invalid draft always counts (the stored plan is valid, so it was edited);
 * a valid one only when its `PATCH` body isn't empty (`"0499"` vs 499 is not a change).
 */
export function isDraftDirty(plan: AdminPlan, draft: PlanDraft | undefined): boolean {
  if (!draft) return false
  if (hasDraftErrors(validatePlanDraft(draft))) return true
  return Object.keys(planPatch(plan, draft)).length > 0
}

// ---------------------------------------------------------------------------------------------
// Formatters

const countFormat = new Intl.NumberFormat('en-BD', { maximumFractionDigits: 0 })

/** `en-BD` grouping, as the rest of the admin: `10,000,000` → `1,00,00,000`. */
export function formatCount(value: number): string {
  return countFormat.format(value)
}

/** `৳1,499`. */
export function formatPlanPrice(value: number): string {
  return `৳${formatCount(value)}`
}

/** What the yearly customer is charged: the per-month price × 12. */
export function yearlyChargeBdt(perMonth: number): number {
  return perMonth * 12
}

/** Hint under the yearly input: `Billed ৳5,388 yearly.`; `null` while the draft value is empty or invalid. */
export function yearlyBilledHint(draft: PlanDraft): string | null {
  if (draft.yearlyMonthlyPriceBdt.trim() === '') return null
  const perMonth = parseWholeNumber(draft.yearlyMonthlyPriceBdt)
  if (perMonth === null || perMonth > PLAN_PRICE_MAX_BDT) return null
  return `Billed ${formatPlanPrice(yearlyChargeBdt(perMonth))} yearly.`
}
