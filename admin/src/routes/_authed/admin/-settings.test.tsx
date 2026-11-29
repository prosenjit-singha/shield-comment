import { QueryClientProvider } from '@tanstack/react-query'
import { createMemoryHistory, RouterProvider } from '@tanstack/react-router'
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type {
  AiConnectionTestResult,
  AiProviderStatus,
  AiSettingsAuditEntry,
  AiSettingsAuditList,
  AiSettingsResponse,
  NeonModel,
} from '@/lib/admin-ai-settings'
import type { PlanAuditEntry, PlanAuditList } from '@/lib/admin-plan-audit'
import type { AdminPlan } from '@/lib/admin-plans'
import { createQueryClient } from '@/lib/query-client'
import { createAppRouter } from '@/router'

// Files prefixed with `-` are ignored by the route generator.
const auth = vi.hoisted(() => ({ getSession: vi.fn(), signOut: vi.fn() }))
vi.mock('@/lib/auth-client', () => ({
  authClient: { getSession: auth.getSession, signOut: auth.signOut },
}))

const superAdmin = {
  data: {
    session: { id: 's1', impersonatedBy: null },
    user: { id: 'u1', email: 'root@shield.bd', name: 'Root Admin', role: 'super_admin', banned: false },
  },
  error: null,
}

const PLANS = '/api/admin/settings/plans'
const AUDIT = '/api/admin/settings/plans/audit'
const AI = '/api/admin/settings/ai'
const AI_TEST = '/api/admin/settings/ai/test'
const AI_AUDIT = '/api/admin/settings/ai/audit'
const PLATFORM = '/api/admin/settings/platform'

function plan(
  sortOrder: number,
  slug: string,
  name: string,
  price: number,
  limits: [number, number, number],
  tier: 0 | 1 | 2,
  yearly: number | null = null,
): AdminPlan {
  return {
    id: `019a0000-0000-7000-8000-00000000000${sortOrder + 1}`,
    slug,
    name,
    sortOrder,
    isActive: true,
    monthlyPriceBdt: price,
    badgeEn: null,
    badgeBn: null,
    descriptionEn: null,
    descriptionBn: null,
    isHighlighted: false,
    yearlyMonthlyPriceBdt: yearly,
    featureConfig: {
      limits: { connectedPages: limits[0], monthlyComments: limits[1], teamSeats: limits[2], workspaces: limits[2], autoReplyTemplates: limits[2] },
      features: {
        banglaAiFilter: true,
        autoHideScams: true,
        customBlocklist: tier >= 1,
        messengerAlerts: tier >= 1,
        whiteLabelReports: tier >= 2,
        prioritySupportApi: tier >= 2,
        aiContextCommentOnly: true,
        aiContextPageName: tier >= 1,
        aiContextPostCaption: tier >= 2,
      },
    },
    createdAt: '2026-11-18T00:00:00.000Z',
    updatedAt: '2026-11-18T00:00:00.000Z',
  }
}

// List prices as seeded; the legacy offer/trial columns are still in the response (read-only until
// PR-T7) and must not reach the editor. Growth is the highlighted plan. The GET lists active plans
// only, so the deactivated Free row (PW-D7) never reaches the screen.
const seeded = [
  plan(1, 'starter', 'Starter', 999, [1, 2500, 1], 0, 449),
  { ...plan(2, 'growth', 'Growth', 2499, [5, 15000, 3], 1, 1349), isHighlighted: true },
  plan(3, 'pro', 'Pro', 5999, [25, 75000, 10], 2, 3599),
] as const satisfies AdminPlan[]
const starter: AdminPlan = seeded[0]

const rootAdmin = { id: 'u1', name: 'Root Admin', email: 'root@shield.bd' }

function auditEntry(n: number, patch: Partial<PlanAuditEntry> = {}): PlanAuditEntry {
  return {
    id: `019a0000-0000-7000-9000-${String(n).padStart(12, '0')}`,
    plan: { id: starter.id, slug: 'starter', name: 'Starter' },
    admin: rootAdmin,
    action: 'UPDATE',
    changes: [{ field: 'featureConfig.limits.teamSeats', before: n, after: n + 1 }],
    ip: '203.0.113.7',
    userAgent: 'Mozilla/5.0 (X11; Linux x86_64) Chrome/140.0',
    createdAt: '2026-11-18T06:00:00.000Z',
    ...patch,
  }
}

function auditPage(items: PlanAuditEntry[], url: URL, total = items.length): PlanAuditList {
  return { items, total, skip: Number(url.searchParams.get('skip')), take: Number(url.searchParams.get('take')) }
}

function providerStatus(defaultModel: string, patch: Partial<AiProviderStatus> = {}): AiProviderStatus {
  return {
    defaultModel,
    model: defaultModel,
    modelSource: 'default',
    baseUrlConfigured: true,
    key: { configured: false, source: 'none', last4: null, unreadable: false, updatedAt: null },
    ...patch,
  }
}

/** The backend's `NEON_MODEL_CATALOG` (M5-T15b), with GPT OSS 120B's output price unpublished to cover `n/a`. */
const CATALOG: NeonModel[] = [
  { code: 'gemini-4-carbon', name: 'Gemini 4 Carbon', lab: 'Google', inputs: ['text', 'image', 'video', 'audio', 'file'], contextWindow: 1_048_576, inputUsdPer1M: 0, outputUsdPer1M: 0, free: true, dialect: 'chat' },
  { code: 'typesafeai-jev-1-14-0', name: 'Jev 1.14', lab: 'TypeSafe AI', inputs: ['text', 'image'], contextWindow: 65_536, inputUsdPer1M: 0.042, outputUsdPer1M: 0, free: false, dialect: 'systemone' },
  { code: 'claude-haiku-5-5', name: 'Claude Haiku 5.5', lab: 'Anthropic', inputs: ['text', 'image', 'file'], contextWindow: 200_000, inputUsdPer1M: 0.1, outputUsdPer1M: 0.5, free: false, dialect: 'chat' },
  { code: 'gpt-oss-20b', name: 'GPT OSS 20B', lab: 'OpenAI', inputs: ['text'], contextWindow: 131_072, inputUsdPer1M: 0.07, outputUsdPer1M: 0.3, free: false, dialect: 'chat' },
  { code: 'gpt-oss-120b', name: 'GPT OSS 120B', lab: 'OpenAI', inputs: ['text'], contextWindow: 131_072, inputUsdPer1M: 0.15, outputUsdPer1M: null, free: false, dialect: 'chat' },
]

/** Neon active from the DB (jev) with a DB key; Anthropic has an .env key (hidden: direct provider). */
function aiSettings(patch: Partial<AiSettingsResponse> = {}): AiSettingsResponse {
  return {
    provider: 'neon',
    providerSource: 'db',
    model: 'typesafeai-jev-1-14-0',
    modelSource: 'db',
    textImageModel: 'claude-haiku-5-5',
    textImageModelSource: 'default',
    textImageEnabled: false,
    catalog: CATALOG,
    configured: true,
    cipherConfigured: true,
    providers: {
      neon: providerStatus('typesafeai-jev-1-14-0', {
        modelSource: 'db',
        key: { configured: true, source: 'db', last4: '1234', unreadable: false, updatedAt: '2026-11-19T04:00:00.000Z' },
      }),
      openai: providerStatus('gpt-4.1-mini'),
      anthropic: providerStatus('claude-haiku-4-5', {
        key: { configured: true, source: 'env', last4: '9876', unreadable: false, updatedAt: null },
      }),
      google: providerStatus('gemini-2.5-flash-lite'),
    },
    updatedAt: '2026-11-19T04:00:00.000Z',
    updatedBy: { id: 'u1', name: 'Root Admin', email: 'root@shield.bd' },
    ...patch,
  }
}

const fetchMock = vi.fn<(input: string, init?: RequestInit) => Promise<Response>>()
let listHandler: () => Response | Promise<Response>
let patchHandler: (id: string, body: unknown) => Response | Promise<Response>
let auditHandler: (url: URL) => Response | Promise<Response>
let aiGetHandler: () => Response | Promise<Response>
let aiPatchHandler: (body: unknown) => Response | Promise<Response>
let aiTestHandler: (body: unknown) => Response | Promise<Response>
let aiAuditHandler: (url: URL) => Response | Promise<Response>
let platformGetHandler: () => Response | Promise<Response>
let platformPatchHandler: (body: unknown) => Response | Promise<Response>

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })
}

function calls(method: string, path?: string) {
  return fetchMock.mock.calls.filter(([input, init]) => {
    const url = new URL(input, 'http://admin.localhost')
    return (
      (init?.method ?? 'GET') === method &&
      (path ? url.pathname === path : url.pathname.startsWith(PLANS) && url.pathname !== AUDIT)
    )
  })
}

function renderSettings() {
  const queryClient = createQueryClient()
  const defaults = queryClient.getDefaultOptions()
  queryClient.setDefaultOptions({ ...defaults, queries: { ...defaults.queries, retry: false } })
  const router = createAppRouter(queryClient, createMemoryHistory({ initialEntries: ['/admin/settings'] }))
  render(
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  )
  return { router, queryClient }
}

beforeEach(() => {
  auth.getSession.mockReset().mockResolvedValue(superAdmin)
  listHandler = () => json({ items: seeded })
  patchHandler = () => json({ statusCode: 500, message: 'unexpected PATCH' }, 500)
  auditHandler = (url) => json(auditPage([], url))
  aiGetHandler = () => json(aiSettings())
  aiPatchHandler = () => json({ statusCode: 500, message: 'unexpected AI PATCH' }, 500)
  aiTestHandler = () => json({ statusCode: 500, message: 'unexpected AI test' }, 500)
  aiAuditHandler = (url) => json({ items: [], total: 0, skip: Number(url.searchParams.get('skip')), take: 20 })
  platformGetHandler = () => json({ supportWhatsappNumber: null, playgroundDailyLimit: 10, updatedAt: null })
  platformPatchHandler = () => json({ statusCode: 500, message: 'unexpected platform PATCH' }, 500)
  fetchMock.mockReset().mockImplementation(async (input, init = {}) => {
    const url = new URL(input, 'http://admin.localhost')
    const method = init.method ?? 'GET'
    if (method === 'GET' && url.pathname === PLANS && url.search === '') return listHandler()
    if (method === 'GET' && url.pathname === AUDIT) return auditHandler(url)
    if (method === 'GET' && url.pathname === AI && url.search === '') return aiGetHandler()
    if (method === 'PATCH' && url.pathname === AI) return aiPatchHandler(JSON.parse(String(init.body)))
    if (method === 'POST' && url.pathname === AI_TEST) return aiTestHandler(JSON.parse(String(init.body)))
    if (method === 'GET' && url.pathname === AI_AUDIT) return aiAuditHandler(url)
    if (method === 'GET' && url.pathname === PLATFORM && url.search === '') return platformGetHandler()
    if (method === 'PATCH' && url.pathname === PLATFORM) return platformPatchHandler(JSON.parse(String(init.body)))
    const match = /^\/api\/admin\/settings\/plans\/([^/]+)$/.exec(url.pathname)
    if (method === 'PATCH' && match) return patchHandler(decodeURIComponent(match[1] ?? ''), JSON.parse(String(init.body)))
    throw new Error(`unexpected fetch ${method} ${url.pathname}${url.search}`)
  })
  vi.stubGlobal('fetch', fetchMock)
})
afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

async function card(name: string) {
  return screen.findByRole('region', { name })
}

function input(region: HTMLElement, label: string) {
  return within(region).getByLabelText(label) as HTMLInputElement
}

function type(el: HTMLElement, value: string) {
  fireEvent.change(el, { target: { value } })
}

function saveButton(region: HTMLElement) {
  return within(region).getByRole('button', { name: 'Save' }) as HTMLButtonElement
}

function hintOf(el: HTMLElement) {
  return (document.getElementById(el.getAttribute('aria-describedby') as string) as HTMLElement).textContent
}

describe('/admin/settings', () => {
  it('renders one card per plan in sortOrder with name, slug, prices, card text, limits and features', async () => {
    // The API orders by sortOrder; the screen keeps that order.
    renderSettings()
    await card('Starter')
    const cards = screen.getAllByTestId('plan-card')
    // Free is retired (PW-D7): not in the API list, no card.
    expect(cards.map((c) => within(c).getByRole('heading', { level: 2 }).textContent)).toEqual([
      'Starter',
      'Growth',
      'Pro',
    ])
    expect(screen.queryByRole('region', { name: 'Free' })).toBeNull()
    expect(cards.map((c) => within(c).getByText(/^(free|starter|growth|pro)$/).textContent)).toEqual([
      'starter',
      'growth',
      'pro',
    ])

    const pro = await card('Pro')
    expect(input(pro, 'Monthly price').value).toBe('5999')
    expect(input(pro, 'Yearly price per month').value).toBe('3599')
    for (const label of ['Badge (English)', 'Badge (Bangla)', 'Description (English)', 'Description (Bangla)']) {
      expect(input(pro, label).value).toBe('')
    }
    expect(input(pro, 'Description (English)').tagName).toBe('TEXTAREA')
    expect(within(pro).getByRole('switch', { name: 'Mark as popular' }).getAttribute('aria-checked')).toBe('false')
    expect(input(pro, 'Connected FB & IG Pages').value).toBe('25')
    expect(input(pro, 'Monthly comments').value).toBe('75000')
    expect(input(pro, 'Workspaces').value).toBe('10')
    // PW-T1b: comments are the limit again (no AI-credit estimate hint).
    const comments = input(pro, 'Monthly comments')
    expect(hintOf(comments)).toBe('')
    type(comments, 'many')
    expect(hintOf(comments)).toBe('Use a whole number (digits only).')
    type(comments, '75000')
    expect(input(pro, 'Team / Moderator Seats').value).toBe('10')
    // 6 features + 3 AI analysis options + the highlight switch (auto-reply is a limit since AR-T1).
    expect(within(pro).getAllByRole('switch')).toHaveLength(10)
    expect(within(pro).getByRole('switch', { name: 'Priority Support & API Webhook Access' }).getAttribute('aria-checked')).toBe('true')
    expect(within(pro).getByText('AI analysis options')).toBeTruthy()
    expect(within(pro).getByRole('switch', { name: 'AI Analysis: + Post Caption' }).getAttribute('aria-checked')).toBe('true')
    const starterCard = await card('Starter')
    expect(within(starterCard).getByRole('switch', { name: 'AI Analysis: Comment Only' }).getAttribute('aria-checked')).toBe('true')
    expect(within(starterCard).getByRole('switch', { name: 'AI Analysis: + Page Name' }).getAttribute('aria-checked')).toBe('false')
    expect(input(pro, 'Monthly price').className).toContain('rounded-full')

    const growth = await card('Growth')
    expect(within(growth).getByText('Popular')).toBeTruthy()
    expect(within(growth).getByRole('switch', { name: 'Mark as popular' }).getAttribute('aria-checked')).toBe('true')
    expect(within(growth).getByRole('switch', { name: 'White-Label CSV/PDF Agency Reports' }).getAttribute('aria-checked')).toBe('false')
    expect(saveButton(growth).disabled).toBe(true)
    expect(within(growth).getByRole('button', { name: 'Reset' })).toHaveProperty('disabled', true)
    expect(calls('GET', PLANS)).toHaveLength(1)
  })

  it('has no offer or trial inputs and previews the list price + English badge (no strike)', async () => {
    renderSettings()
    for (const name of ['Starter', 'Growth', 'Pro']) {
      const region = await card(name)
      for (const label of ['Original price', 'Offer price', 'Offer badge', 'Trial comment limit']) {
        expect(within(region).queryByLabelText(label)).toBeNull()
      }
      expect(within(region).queryByRole('radiogroup')).toBeNull()
      expect(within(region).queryByTestId('trial-section')).toBeNull()
      expect(within(region).queryByTestId('preview-struck')).toBeNull()
      expect(within(region).queryByTestId('preview-badge')).toBeNull()
      expect(within(region).queryByText(/^Saves/)).toBeNull()
    }
    const starterCard = await card('Starter')
    const preview = within(starterCard).getByTestId('price-preview')
    expect(within(preview).getByTestId('preview-price').textContent).toBe('৳999')
    type(input(starterCard, 'Badge (English)'), '  Popular ')
    expect(within(preview).getByTestId('preview-badge').textContent).toBe('Popular')
    expect(within(preview).getByTestId('preview-badge').className).toContain('rounded-full')
    type(input(starterCard, 'Monthly price'), 'x')
    expect(within(preview).getByTestId('preview-price').textContent).toBe('—')
  })

  it('edits → dirty → Save sends the minimal PATCH body, toasts and ends clean', async () => {
    let saved: AdminPlan | undefined
    patchHandler = (id) => {
      expect(id).toBe(starter.id)
      saved = {
        ...starter,
        monthlyPriceBdt: 1199,
        badgeEn: 'Popular',
        descriptionBn: 'ছোট দোকানের জন্য',
        featureConfig: {
          limits: { ...starter.featureConfig.limits, teamSeats: 2 },
          features: { ...starter.featureConfig.features, customBlocklist: true },
        },
        updatedAt: '2026-11-18T09:00:00.000Z',
      }
      return json({ plan: saved })
    }
    listHandler = () => json({ items: seeded.map((p): AdminPlan => (saved && p.id === saved.id ? saved : p)) })
    renderSettings()
    const region = await card('Starter')
    expect(region.dataset.dirty).toBeUndefined()

    type(input(region, 'Monthly price'), '1199')
    type(input(region, 'Badge (English)'), '  Popular ')
    type(input(region, 'Description (Bangla)'), ' ছোট দোকানের জন্য ')
    type(input(region, 'Team / Moderator Seats'), '2')
    fireEvent.click(within(region).getByRole('switch', { name: 'Custom Keyword & BD Phone Blocklist' }))

    expect(region.dataset.dirty).toBe('true')
    expect(within(region).getByTestId('unsaved').textContent).toBe('Unsaved changes')
    expect(within(region).getByText('7/24')).toBeTruthy()
    expect(within(region).getByText('16/160')).toBeTruthy()

    fireEvent.click(saveButton(region))

    await waitFor(() => expect(calls('PATCH')).toHaveLength(1))
    const [url, init] = calls('PATCH')[0] ?? ['']
    expect(url).toBe(`${PLANS}/${starter.id}`)
    expect(JSON.parse(String(init?.body))).toEqual({
      monthlyPriceBdt: 1199,
      badgeEn: 'Popular',
      descriptionBn: 'ছোট দোকানের জন্য',
      featureConfig: { limits: { teamSeats: 2 }, features: { customBlocklist: true } },
    })

    expect(await screen.findByText('Starter saved.')).toBeTruthy()
    await waitFor(() => expect(region.dataset.dirty).toBeUndefined())
    expect(within(region).queryByTestId('unsaved')).toBeNull()
    expect(input(region, 'Monthly price').value).toBe('1199')
    expect(input(region, 'Badge (English)').value).toBe('Popular')
    expect(saveButton(region).disabled).toBe(true)
    // The list is refreshed after the save.
    await waitFor(() => expect(calls('GET', PLANS)).toHaveLength(2))
  })

  it('sends null for blanked card text', async () => {
    listHandler = () =>
      json({ items: seeded.map((p) => (p.id === starter.id ? { ...p, badgeEn: 'Popular', descriptionEn: 'For new shops' } : p)) })
    patchHandler = () => json({ plan: starter })
    renderSettings()
    const region = await card('Starter')
    expect(input(region, 'Badge (English)').value).toBe('Popular')
    type(input(region, 'Badge (English)'), '   ')
    type(input(region, 'Description (English)'), '')
    fireEvent.click(saveButton(region))
    await waitFor(() => expect(calls('PATCH')).toHaveLength(1))
    expect(JSON.parse(String(calls('PATCH')[0]?.[1]?.body))).toEqual({ badgeEn: null, descriptionEn: null })
  })

  it('validates badge (24) and description (160) lengths inline and disables Save', async () => {
    renderSettings()
    const region = await card('Starter')
    type(input(region, 'Badge (Bangla)'), 'ক'.repeat(25))
    expect(hintOf(input(region, 'Badge (Bangla)'))).toContain('Up to 24 characters.')
    expect(input(region, 'Badge (Bangla)').getAttribute('aria-invalid')).toBe('true')
    expect(within(region).getByText('25/24').className).toContain('text-destructive')
    expect(saveButton(region).disabled).toBe(true)
    type(input(region, 'Badge (Bangla)'), 'ক'.repeat(24))
    expect(saveButton(region).disabled).toBe(false)

    type(input(region, 'Description (English)'), 'x'.repeat(161))
    expect(hintOf(input(region, 'Description (English)'))).toContain('Up to 160 characters.')
    expect(saveButton(region).disabled).toBe(true)
    fireEvent.submit(saveButton(region).closest('form') as HTMLFormElement)
    expect(calls('PATCH')).toHaveLength(0)
    // Surrounding spaces don't count.
    type(input(region, 'Description (English)'), ` ${'x'.repeat(160)} `)
    expect(saveButton(region).disabled).toBe(false)

    type(input(region, 'Monthly comments'), '10000001')
    expect(within(region).getByText(`Must be ${new Intl.NumberFormat('en-BD').format(10_000_000)} or less.`)).toBeTruthy()
    expect(saveButton(region).disabled).toBe(true)
  })

  it('Reset brings back the stored values', async () => {
    renderSettings()
    const region = await card('Growth')
    type(input(region, 'Monthly price'), '1799')
    fireEvent.click(within(region).getByRole('switch', { name: 'WhatsApp & Telegram Alerts' }))
    expect(region.dataset.dirty).toBe('true')

    fireEvent.click(within(region).getByRole('button', { name: 'Reset' }))
    expect(region.dataset.dirty).toBeUndefined()
    expect(input(region, 'Monthly price').value).toBe('2499')
    expect(within(region).getByRole('switch', { name: 'WhatsApp & Telegram Alerts' }).getAttribute('aria-checked')).toBe('true')
    expect(saveButton(region).disabled).toBe(true)
    expect(calls('PATCH')).toHaveLength(0)
  })

  it('a 400 shows the backend message and keeps the edit', async () => {
    patchHandler = () => json({ statusCode: 400, message: 'property offerPriceBdt should not exist' }, 400)
    renderSettings()
    const region = await card('Pro')
    type(input(region, 'Monthly price'), '4999')
    fireEvent.click(saveButton(region))

    const alert = await within(region).findByRole('alert')
    expect(alert.textContent).toBe('property offerPriceBdt should not exist')
    expect(await screen.findByText('Pro was not saved.')).toBeTruthy()
    expect(region.dataset.dirty).toBe('true')
    expect(input(region, 'Monthly price').value).toBe('4999')

    // Editing again clears the message.
    type(input(region, 'Monthly price'), '4998')
    expect(within(region).queryByRole('alert')).toBeNull()
  })

  it('a 404 toasts and refreshes the list', async () => {
    patchHandler = () => json({ statusCode: 404, message: 'Plan not found' }, 404)
    renderSettings()
    const region = await card('Growth')
    type(input(region, 'Team / Moderator Seats'), '4')
    fireEvent.click(saveButton(region))
    expect(await screen.findByText('Growth no longer exists.')).toBeTruthy()
    await waitFor(() => expect(calls('GET', PLANS)).toHaveLength(2))
  })

  it('shows skeletons while loading', async () => {
    let release: (res: Response) => void = () => {}
    listHandler = () => new Promise<Response>((resolve) => (release = resolve))
    renderSettings()
    expect((await screen.findAllByTestId('plan-skeleton')).length).toBe(3)
    expect(screen.queryAllByTestId('plan-card')).toHaveLength(0)
    await act(async () => release(json({ items: seeded })))
    expect(await card('Starter')).toBeTruthy()
    expect(screen.queryAllByTestId('plan-skeleton')).toHaveLength(0)
  })

  it('shows "No plans" for an empty list', async () => {
    listHandler = () => json({ items: [] })
    renderSettings()
    expect(await screen.findByRole('heading', { name: 'No plans' })).toBeTruthy()
    expect(screen.queryAllByTestId('plan-card')).toHaveLength(0)
  })

  it('shows the error state and recovers with Try again', async () => {
    listHandler = () => json({ statusCode: 500, message: 'Internal server error' }, 500)
    renderSettings()
    const alert = await screen.findByRole('alert')
    expect(within(alert).getByText("Couldn't load plans")).toBeTruthy()
    expect(within(alert).getByText('Internal server error')).toBeTruthy()

    listHandler = () => json({ items: seeded })
    fireEvent.click(within(alert).getByRole('button', { name: 'Try again' }))
    expect(await card('Pro')).toBeTruthy()
    expect(screen.queryByRole('alert')).toBeNull()
  })

  it('asks before leaving with unsaved changes', async () => {
    const { router } = renderSettings()
    const region = await card('Starter')
    type(input(region, 'Monthly price'), '599')

    act(() => void router.navigate({ to: '/admin/billing' }))
    const dialog = await screen.findByRole('dialog', { name: 'Leave without saving?' })
    expect(within(dialog).getByText('One plan has unsaved changes. They will be lost.')).toBeTruthy()
    fireEvent.click(within(dialog).getByRole('button', { name: 'Stay' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    expect(router.state.location.pathname).toBe('/admin/settings')
    expect(input(region, 'Monthly price').value).toBe('599')

    act(() => void router.navigate({ to: '/admin/billing' }))
    fireEvent.click(
      within(await screen.findByRole('dialog', { name: 'Leave without saving?' })).getByRole('button', {
        name: 'Discard changes',
      }),
    )
    await waitFor(() => expect(router.state.location.pathname).toBe('/admin/billing'))
  })

  it('leaves without asking when nothing is dirty', async () => {
    const { router } = renderSettings()
    await card('Starter')
    act(() => void router.navigate({ to: '/admin/billing' }))
    await waitFor(() => expect(router.state.location.pathname).toBe('/admin/billing'))
    expect(screen.queryByRole('dialog')).toBeNull()
  })
})

describe('/admin/settings yearly price (PW-T7)', () => {
  it('shows the yearly per-month price on every plan with the yearly charge hint', async () => {
    renderSettings()
    const yearly = input(await card('Starter'), 'Yearly price per month')
    expect(yearly.value).toBe('449')
    expect(hintOf(yearly)).toBe('Billed ৳5,388 yearly.')
    expect(hintOf(input(await card('Pro'), 'Yearly price per month'))).toBe(
      `Billed ৳${new Intl.NumberFormat('en-BD').format(43_188)} yearly.`,
    )
  })

  it('clearing yearly PATCHes null', async () => {
    patchHandler = (_id, body) => json({ plan: { ...starter, ...(body as Partial<AdminPlan>) } })
    renderSettings()
    const region = await card('Starter')
    type(input(region, 'Yearly price per month'), '')
    expect(hintOf(input(region, 'Yearly price per month'))).toBe('Empty = no yearly option.')
    fireEvent.click(saveButton(region))
    await waitFor(() => expect(calls('PATCH')).toHaveLength(1))
    expect(JSON.parse(String(calls('PATCH')[0]?.[1]?.body))).toEqual({ yearlyMonthlyPriceBdt: null })
  })

  it('caps the yearly price at the monthly list price (not the legacy offer)', async () => {
    patchHandler = (_id, body) => json({ plan: { ...seeded[1], ...(body as Partial<AdminPlan>) } })
    renderSettings()
    const starterCard = await card('Starter')
    type(input(starterCard, 'Yearly price per month'), '1000')
    expect(within(starterCard).getByText("Can't be more than the monthly price (৳999).")).toBeTruthy()
    expect(input(starterCard, 'Yearly price per month').getAttribute('aria-invalid')).toBe('true')
    expect(saveButton(starterCard).disabled).toBe(true)
    // ৳949 is above the legacy offer (৳499) but fine.
    type(input(starterCard, 'Yearly price per month'), '949')
    expect(saveButton(starterCard).disabled).toBe(false)

    const growth = await card('Growth')
    type(input(growth, 'Yearly price per month'), '2349')
    fireEvent.click(saveButton(growth))
    await waitFor(() => expect(calls('PATCH')).toHaveLength(1))
    expect(calls('PATCH')[0]?.[0]).toBe(`${PLANS}/${seeded[1].id}`)
    expect(JSON.parse(String(calls('PATCH')[0]?.[1]?.body))).toEqual({ yearlyMonthlyPriceBdt: 2349 })
  })

  it('shows a 400 from the yearly rule as today', async () => {
    patchHandler = () =>
      json({ statusCode: 400, message: 'yearlyMonthlyPriceBdt (2500) must not be greater than the monthly price (2499)' }, 400)
    renderSettings()
    const region = await card('Growth')
    type(input(region, 'Yearly price per month'), '1400')
    fireEvent.click(saveButton(region))
    expect((await within(region).findByRole('alert')).textContent).toBe(
      'yearlyMonthlyPriceBdt (2500) must not be greater than the monthly price (2499)',
    )
    expect(input(region, 'Yearly price per month').value).toBe('1400')
  })
})

describe('/admin/settings highlighted plan (PR-D9)', () => {
  it('saving the switch sends isHighlighted and the refreshed list moves the highlight', async () => {
    let saved = false
    const pro = seeded[2]
    patchHandler = (id, body) => {
      expect(id).toBe(pro.id)
      saved = true
      return json({ plan: { ...pro, ...(body as Partial<AdminPlan>) } })
    }
    // The server clears the flag on Growth in the same transaction.
    listHandler = () =>
      json({ items: seeded.map((p) => (saved ? { ...p, isHighlighted: p.id === pro.id } : p)) })
    renderSettings()
    const proCard = await card('Pro')
    fireEvent.click(within(proCard).getByRole('switch', { name: 'Mark as popular' }))
    expect(within(proCard).getByText('One plan only: saving it removes “popular” from the others. Clients see this plan with the pink button and glow.')).toBeTruthy()
    fireEvent.click(saveButton(proCard))
    await waitFor(() => expect(calls('PATCH')).toHaveLength(1))
    expect(JSON.parse(String(calls('PATCH')[0]?.[1]?.body))).toEqual({ isHighlighted: true })

    await waitFor(() => expect(calls('GET', PLANS)).toHaveLength(2))
    const growth = await card('Growth')
    await waitFor(() =>
      expect(within(growth).getByRole('switch', { name: 'Mark as popular' }).getAttribute('aria-checked')).toBe('false'),
    )
    expect(within(growth).queryByText('Popular')).toBeNull()
    expect(within(proCard).getByText('Popular')).toBeTruthy()
  })

  it('un-highlighting sends false', async () => {
    // Starter highlighted here (Growth saves in the history test; toasts outlive a test).
    listHandler = () => json({ items: seeded.map((p) => ({ ...p, isHighlighted: p.id === starter.id })) })
    patchHandler = (_id, body) => json({ plan: { ...starter, ...(body as Partial<AdminPlan>) } })
    renderSettings()
    const region = await card('Starter')
    fireEvent.click(within(region).getByRole('switch', { name: 'Mark as popular' }))
    fireEvent.click(saveButton(region))
    await waitFor(() => expect(calls('PATCH')).toHaveLength(1))
    expect(JSON.parse(String(calls('PATCH')[0]?.[1]?.body))).toEqual({ isHighlighted: false })
  })
})

describe('/admin/settings support WhatsApp number (PR-D18)', () => {
  const region = () => screen.findByRole('region', { name: 'Support WhatsApp number' })
  const field = (el: HTMLElement) => within(el).getByLabelText('WhatsApp number') as HTMLInputElement
  const save = (el: HTMLElement) => within(el).getByRole('button', { name: 'Save' }) as HTMLButtonElement
  const platformPatches = () => calls('PATCH', PLATFORM).map(([, init]) => JSON.parse(String(init?.body)) as unknown)

  it('saves a valid number (trimmed) and shows when it was saved', async () => {
    platformPatchHandler = (body) =>
      json({ playgroundDailyLimit: 10, ...(body as object), updatedAt: '2026-11-20T04:00:00.000Z' })
    renderSettings()
    const card = await region()
    await waitFor(() => expect(within(card).getByTestId('whatsapp-saved').textContent).toBe('Never saved.'))
    expect(save(card).disabled).toBe(true)
    expect(hintOf(field(card))).toBe('Country code + number, digits only, e.g. 8801712345678.')
    expect(field(card).className).toContain('rounded-full')

    type(field(card), ' 8801712345678 ')
    expect(save(card).disabled).toBe(false)
    fireEvent.click(save(card))
    await waitFor(() => expect(platformPatches()).toEqual([{ supportWhatsappNumber: '8801712345678' }]))
    expect(await screen.findByText('WhatsApp number saved.')).toBeTruthy()
    // 04:00 UTC = 10:00 Dhaka.
    await waitFor(() => expect(within(card).getByTestId('whatsapp-saved').textContent).toBe('Last saved 20 Nov 2026, 10:00.'))
    expect(field(card).value).toBe('8801712345678')
    expect(save(card).disabled).toBe(true)
  })

  it.each(['01712345678', '8801212345678', '88017123456789', '+8801712345678', 'abc'])(
    'flags %j inline and sends nothing',
    async (value) => {
      renderSettings()
      const card = await region()
      await within(card).findByTestId('whatsapp-saved')
      type(field(card), value)
      expect(within(card).getByRole('alert').textContent).toBe('Use 13 digits with the country code, e.g. 8801712345678.')
      expect(field(card).getAttribute('aria-invalid')).toBe('true')
      expect(save(card).disabled).toBe(true)
      fireEvent.submit(save(card).closest('form') as HTMLFormElement)
      expect(platformPatches()).toHaveLength(0)
    },
  )

  it('emptying a saved number clears it with null', async () => {
    platformGetHandler = () =>
      json({ supportWhatsappNumber: '8801912345678', playgroundDailyLimit: 10, updatedAt: '2026-11-19T04:00:00.000Z' })
    platformPatchHandler = () =>
      json({ supportWhatsappNumber: null, playgroundDailyLimit: 10, updatedAt: '2026-11-20T04:00:00.000Z' })
    renderSettings()
    const card = await region()
    await waitFor(() => expect(field(card).value).toBe('8801912345678'))
    expect(within(card).getByTestId('whatsapp-saved').textContent).toBe('Last saved 19 Nov 2026, 10:00.')
    type(field(card), '  ')
    expect(within(card).queryByRole('alert')).toBeNull()
    fireEvent.click(save(card))
    await waitFor(() => expect(platformPatches()).toEqual([{ supportWhatsappNumber: null }]))
    expect(await screen.findByText('WhatsApp number cleared.')).toBeTruthy()
    await waitFor(() => expect(field(card).value).toBe(''))
  })

  it('shows a 400 message from the backend', async () => {
    platformPatchHandler = () =>
      json({ statusCode: 400, message: 'supportWhatsappNumber must be a Bangladesh mobile number like 8801712345678' }, 400)
    renderSettings()
    const card = await region()
    await within(card).findByTestId('whatsapp-saved')
    type(field(card), '8801712345678')
    fireEvent.click(save(card))
    expect((await within(card).findByRole('alert')).textContent).toMatch(/Bangladesh mobile number/)
    expect(field(card).value).toBe('8801712345678')
  })
})

describe('/admin/settings playground limit (M6-T7b)', () => {
  const region = () => screen.findByRole('region', { name: 'Playground' })
  const field = (el: HTMLElement) =>
    within(el).getByLabelText('Playground tests per workspace per day') as HTMLInputElement
  const save = (el: HTMLElement) => within(el).getByRole('button', { name: 'Save' }) as HTMLButtonElement
  const platformPatches = () => calls('PATCH', PLATFORM).map(([, init]) => JSON.parse(String(init?.body)) as unknown)

  it('shows the stored limit and saves only playgroundDailyLimit', async () => {
    platformGetHandler = () =>
      json({ supportWhatsappNumber: '8801912345678', playgroundDailyLimit: 10, updatedAt: '2026-11-19T04:00:00.000Z' })
    platformPatchHandler = (body) =>
      json({ supportWhatsappNumber: '8801912345678', ...(body as object), updatedAt: '2026-11-20T04:00:00.000Z' })
    renderSettings()
    const card = await region()
    await waitFor(() => expect(field(card).value).toBe('10'))
    expect(hintOf(field(card))).toBe('0 turns the playground off.')
    expect(field(card).className).toContain('rounded-full')
    expect(save(card).disabled).toBe(true)

    // A typed WhatsApp draft survives the limit save (each card re-keys on its own value).
    const whatsapp = await screen.findByRole('region', { name: 'Support WhatsApp number' })
    type(within(whatsapp).getByLabelText('WhatsApp number'), '8801712345678')

    type(field(card), '25')
    fireEvent.click(save(card))
    await waitFor(() => expect(platformPatches()).toEqual([{ playgroundDailyLimit: 25 }]))
    expect(await screen.findByText('Playground limit saved.')).toBeTruthy()
    await waitFor(() => expect(save(card).disabled).toBe(true))
    expect(field(card).value).toBe('25')
    expect((within(whatsapp).getByLabelText('WhatsApp number') as HTMLInputElement).value).toBe('8801712345678')
  })

  it('0 is allowed (turns the playground off)', async () => {
    platformPatchHandler = (body) => json({ supportWhatsappNumber: null, ...(body as object), updatedAt: '2026-11-20T04:00:00.000Z' })
    renderSettings()
    const card = await region()
    await waitFor(() => expect(field(card).value).toBe('10'))
    type(field(card), '0')
    expect(within(card).queryByRole('alert')).toBeNull()
    fireEvent.click(save(card))
    await waitFor(() => expect(platformPatches()).toEqual([{ playgroundDailyLimit: 0 }]))
  })

  it.each(['1001', '-1', '2.5', ''])('flags %j inline and sends nothing', async (value) => {
    renderSettings()
    const card = await region()
    await waitFor(() => expect(field(card).value).toBe('10'))
    type(field(card), value)
    expect(within(card).getByRole('alert').textContent).toBe('Enter a whole number from 0 to 1,000.')
    expect(field(card).getAttribute('aria-invalid')).toBe('true')
    expect(save(card).disabled).toBe(true)
    fireEvent.submit(save(card).closest('form') as HTMLFormElement)
    expect(platformPatches()).toHaveLength(0)
  })

  it('shows a 400 message from the backend and keeps the edit', async () => {
    platformPatchHandler = () =>
      json({ statusCode: 400, message: 'playgroundDailyLimit must not be greater than 1000' }, 400)
    renderSettings()
    const card = await region()
    await waitFor(() => expect(field(card).value).toBe('10'))
    type(field(card), '30')
    fireEvent.click(save(card))
    expect((await within(card).findByRole('alert')).textContent).toBe('playgroundDailyLimit must not be greater than 1000')
    expect(field(card).value).toBe('30')
  })
})

describe('/admin/settings change history', () => {
  function history() {
    return screen.findByRole('region', { name: 'Change history' })
  }
  function auditCalls() {
    return fetchMock.mock.calls
      .map(([input]) => new URL(input, 'http://admin.localhost'))
      .filter((url) => url.pathname === AUDIT)
      .map((url) => Object.fromEntries(url.searchParams))
  }

  it('lists who, when, the action and every field before → after', async () => {
    auditHandler = (url) =>
      json(
        auditPage(
          [
            auditEntry(2, {
              changes: [
                { field: 'originalPriceBdt', before: 999, after: 1199 },
                { field: 'offerPriceBdt', before: 499, after: null },
                { field: 'offerBadge', before: '50% Launch Offer', after: null },
                { field: 'monthlyPriceBdt', before: 1199, after: 999 },
                { field: 'badgeEn', before: null, after: 'Popular' },
                { field: 'descriptionBn', before: 'পুরনো', after: null },
                { field: 'isHighlighted', before: false, after: true },
                // Rows from M5-T11 keep the AI-credit field name (PW-T1b renamed it back).
                { field: 'featureConfig.limits.monthlyAiCredits', before: 2500, after: 5000 },
                { field: 'featureConfig.limits.monthlyComments', before: 5000, after: 6000 },
                { field: 'featureConfig.features.customBlocklist', before: false, after: true },
              ],
            }),
            auditEntry(1, {
              plan: { id: seeded[2].id, slug: 'pro', name: 'Pro' },
              admin: { id: 'u2', name: 'Ops Admin', email: 'ops@shield.bd' },
              ip: null,
              userAgent: null,
              createdAt: '2026-11-17T18:30:00.000Z',
            }),
          ],
          url,
        ),
      )
    renderSettings()
    const panel = await history()
    const entries = await within(panel).findAllByTestId('audit-entry')
    expect(entries).toHaveLength(2)
    expect(auditCalls()).toEqual([{ skip: '0', take: '20' }])

    const [first, second] = entries as [HTMLElement, HTMLElement]
    expect(within(first).getByText('Updated')).toBeTruthy()
    expect(within(first).getByText('Starter')).toBeTruthy()
    expect(within(first).getByText('Root Admin')).toBeTruthy()
    expect(within(first).getByText('root@shield.bd')).toBeTruthy()
    // 06:00 UTC = 12:00 in Dhaka (UTC+6).
    const time = first.querySelector('time') as HTMLTimeElement
    expect(time.dateTime).toBe('2026-11-18T06:00:00.000Z')
    expect(time.textContent).toBe('18 Nov 2026, 12:00')

    const rows = within(first)
      .getAllByTestId('audit-change')
      .map((row) => [
        row.firstElementChild?.textContent,
        within(row).getByTestId('audit-before').textContent,
        within(row).getByTestId('audit-after').textContent,
      ])
    expect(rows).toEqual([
      ['Original price', '৳999', '৳1,199'],
      ['Offer price', '৳499', 'None'],
      ['Offer badge', '“50% Launch Offer”', 'None'],
      ['Monthly price', '৳1,199', '৳999'],
      ['Badge (English)', 'None', '“Popular”'],
      ['Description (Bangla)', '“পুরনো”', 'None'],
      ['Popular', 'No', 'Yes'],
      ['Monthly AI credits', new Intl.NumberFormat('en-BD').format(2500), new Intl.NumberFormat('en-BD').format(5000)],
      ['Monthly comments', new Intl.NumberFormat('en-BD').format(5000), new Intl.NumberFormat('en-BD').format(6000)],
      ['Custom Keyword & BD Phone Blocklist', 'Off', 'On'],
    ])
    const clientInfo = within(first).getByTestId('audit-client')
    expect(clientInfo.textContent).toBe('IP 203.0.113.7 · Mozilla/5.0 (X11; Linux x86_64) Chrome/140.0')
    expect(clientInfo.className).toContain('text-muted-foreground')

    expect(within(second).getByText('Pro')).toBeTruthy()
    expect(within(second).getByText('Ops Admin')).toBeTruthy()
    // 18:30 UTC on the 17th is already the 18th in Dhaka.
    expect(second.querySelector('time')?.textContent).toBe('18 Nov 2026, 00:30')
    expect(within(second).getByText('Team / Moderator Seats')).toBeTruthy()
    expect(within(second).queryByTestId('audit-client')).toBeNull()
    expect(within(panel).getByText('1–2 of 2 changes')).toBeTruthy()
  })

  it('pages through the history 20 at a time', async () => {
    auditHandler = (url) => {
      const skip = Number(url.searchParams.get('skip'))
      const items = Array.from({ length: Math.min(20, 45 - skip) }, (_, i) => auditEntry(skip + i))
      return json(auditPage(items, url, 45))
    }
    renderSettings()
    const panel = await history()
    expect(await within(panel).findAllByTestId('audit-entry')).toHaveLength(20)
    const nav = within(panel).getByRole('navigation', { name: 'Change history pages' })
    expect(within(nav).getByText('1–20 of 45 changes')).toBeTruthy()
    expect(within(nav).getByText('1 / 3')).toBeTruthy()
    expect(within(nav).getByRole('button', { name: 'Previous page' })).toHaveProperty('disabled', true)

    fireEvent.click(within(nav).getByRole('button', { name: 'Next page' }))
    expect(await within(panel).findByText('21–40 of 45 changes')).toBeTruthy()
    fireEvent.click(within(nav).getByRole('button', { name: 'Next page' }))
    expect(await within(panel).findByText('41–45 of 45 changes')).toBeTruthy()
    expect(within(panel).getAllByTestId('audit-entry')).toHaveLength(5)
    expect(within(nav).getByText('3 / 3')).toBeTruthy()
    expect(within(nav).getByRole('button', { name: 'Next page' })).toHaveProperty('disabled', true)

    fireEvent.click(within(nav).getByRole('button', { name: 'Previous page' }))
    expect(await within(panel).findByText('21–40 of 45 changes')).toBeTruthy()
    expect(auditCalls().map((q) => q.skip)).toEqual(['0', '20', '40'])
    // Page 2 came back from the cache: no 4th request.
    expect(auditCalls()).toHaveLength(3)
    expect(auditCalls().every((q) => q.take === '20' && q.planId === undefined)).toBe(true)
  })

  it('filters by plan and goes back to the first page', async () => {
    auditHandler = (url) => {
      const planId = url.searchParams.get('planId')
      if (planId === seeded[1].id) return json(auditPage([], url))
      if (planId === starter.id) return json(auditPage([auditEntry(7)], url))
      const skip = Number(url.searchParams.get('skip'))
      return json(auditPage(Array.from({ length: Math.min(20, 30 - skip) }, (_, i) => auditEntry(skip + i + 100)), url, 30))
    }
    renderSettings()
    const panel = await history()
    await within(panel).findByText('1–20 of 30 changes')
    const filter = within(panel).getByRole('group', { name: 'Filter by plan' })
    expect(within(filter).getAllByRole('button').map((b) => b.textContent)).toEqual([
      'All plans',
      'Starter',
      'Growth',
      'Pro',
    ])
    expect(within(filter).getByRole('button', { name: 'All plans' }).getAttribute('aria-pressed')).toBe('true')

    fireEvent.click(within(panel).getByRole('button', { name: 'Next page' }))
    await within(panel).findByText('21–30 of 30 changes')

    fireEvent.click(within(filter).getByRole('button', { name: 'Starter' }))
    expect(await within(panel).findByText('1–1 of 1 change')).toBeTruthy()
    expect(within(filter).getByRole('button', { name: 'Starter' }).getAttribute('aria-pressed')).toBe('true')
    expect(within(filter).getByRole('button', { name: 'All plans' }).getAttribute('aria-pressed')).toBe('false')
    expect(auditCalls().at(-1)).toEqual({ skip: '0', take: '20', planId: starter.id })

    fireEvent.click(within(filter).getByRole('button', { name: 'Growth' }))
    expect(await within(panel).findByRole('heading', { name: 'No changes to Growth yet' })).toBeTruthy()
    expect(within(panel).queryByRole('navigation')).toBeNull()
    expect(auditCalls().at(-1)).toEqual({ skip: '0', take: '20', planId: seeded[1].id })
  })

  it('shows skeletons, then the empty state', async () => {
    let release: (res: Response) => void = () => {}
    auditHandler = () => new Promise<Response>((resolve) => (release = resolve))
    renderSettings()
    const panel = await history()
    expect(await within(panel).findAllByTestId('audit-skeleton')).toHaveLength(3)
    await act(async () => release(json({ items: [], total: 0, skip: 0, take: 20 })))
    expect(await within(panel).findByRole('heading', { name: 'No plan changes yet' })).toBeTruthy()
    expect(within(panel).queryAllByTestId('audit-skeleton')).toHaveLength(0)
    expect(within(panel).queryByRole('navigation')).toBeNull()
  })

  it('shows the error state and recovers with Try again', async () => {
    auditHandler = () => json({ statusCode: 500, message: 'Audit store unavailable' }, 500)
    renderSettings()
    const panel = await history()
    const alert = await within(panel).findByRole('alert')
    expect(within(alert).getByText("Couldn't load the change history")).toBeTruthy()
    expect(within(alert).getByText('Audit store unavailable')).toBeTruthy()
    // The plan editors still work.
    expect(await card('Pro')).toBeTruthy()

    auditHandler = (url) => json(auditPage([auditEntry(1)], url))
    fireEvent.click(within(alert).getByRole('button', { name: 'Try again' }))
    expect(await within(panel).findAllByTestId('audit-entry')).toHaveLength(1)
    expect(within(panel).queryByRole('alert')).toBeNull()
  })

  it('a save refetches the history so the new entry shows up', async () => {
    let saved = false
    patchHandler = () => {
      saved = true
      const growth = seeded[1]
      return json({ plan: { ...growth, featureConfig: { ...growth.featureConfig, limits: { ...growth.featureConfig.limits, teamSeats: 4 } } } })
    }
    auditHandler = (url) =>
      json(
        auditPage(
          saved
            ? [auditEntry(9, { id: 'new-entry', plan: { id: seeded[1].id, slug: 'growth', name: 'Growth' }, changes: [{ field: 'featureConfig.limits.teamSeats', before: 3, after: 4 }] })]
            : [],
          url,
        ),
      )
    renderSettings()
    const panel = await history()
    await within(panel).findByRole('heading', { name: 'No plan changes yet' })

    // Growth: toasts outlive a test and Starter saves elsewhere.
    const region = await card('Growth')
    type(input(region, 'Team / Moderator Seats'), '4')
    fireEvent.click(saveButton(region))
    expect(await screen.findByText('Growth saved.')).toBeTruthy()

    const entry = await within(panel).findByTestId('audit-entry')
    expect(within(entry).getByText('Team / Moderator Seats')).toBeTruthy()
    expect(within(entry).getByTestId('audit-before').textContent).toBe('3')
    expect(within(entry).getByTestId('audit-after').textContent).toBe('4')
    expect(auditCalls()).toHaveLength(2)
  })
})

describe('/admin/settings AI provider', () => {
  const KEY = 'sk-live-TOPSECRET-5678'
  const AI_KEY_PATH = ['admin', 'ai-settings', 'settings']

  function aiCard() {
    return screen.findByTestId('ai-provider-card')
  }
  function neonKey(card: HTMLElement) {
    return within(card).getByTestId('ai-key-neon')
  }
  function select(card: HTMLElement, label: string) {
    return within(card).getByLabelText(label) as HTMLSelectElement
  }
  function optionLabels(el: HTMLSelectElement) {
    return Array.from(el.options).map((o) => o.textContent)
  }
  function aiCalls(method: string, path: string) {
    return fetchMock.mock.calls
      .filter(([input, init]) => (init?.method ?? 'GET') === method && new URL(input, 'http://admin.localhost').pathname === path)
      .map(([input, init]) => ({ url: new URL(input, 'http://admin.localhost'), body: init?.body ? JSON.parse(String(init.body)) : undefined }))
  }
  function aiSave(card: HTMLElement) {
    return within(card).getByRole('button', { name: 'Save' }) as HTMLButtonElement
  }

  it('shows Neon only: two model dropdowns with price + context, the switch and the Neon key', async () => {
    renderSettings()
    const card = await aiCard()
    expect(within(card).getByTestId('ai-status').textContent).toBe('AI calls on')
    expect(within(card).getByTestId('ai-active').textContent).toBe('In use: Neon AI gateway database · typesafeai-jev-1-14-0 database')
    expect(within(card).getByText(/Saved by Root Admin/)).toBeTruthy()

    // No provider choice, no direct-provider keys.
    expect(within(card).queryAllByRole('radio')).toHaveLength(0)
    for (const label of ['OpenAI API key', 'Anthropic API key', 'Google API key', 'Model']) {
      expect(within(card).queryByLabelText(label)).toBeNull()
    }
    expect(within(card).queryByTestId('ai-direct-provider')).toBeNull()

    const text = select(card, 'Text model')
    expect(text.value).toBe('typesafeai-jev-1-14-0')
    expect(text.className).toContain('rounded-full')
    expect(optionLabels(text)).toEqual([
      'Gemini 4 Carbon · Google · Free · 1M context',
      'Jev 1.14 · TypeSafe AI · in $0.042 / out $0.00 per 1M · 66K context',
      'Claude Haiku 5.5 · Anthropic · in $0.10 / out $0.50 per 1M · 200K context',
      'GPT OSS 20B · OpenAI · in $0.07 / out $0.30 per 1M · 131K context',
      'GPT OSS 120B · OpenAI · in $0.15 / out n/a per 1M · 131K context',
    ])
    const image = select(card, 'Text + Image model')
    expect(image.value).toBe('claude-haiku-5-5')
    expect(Array.from(image.options).map((o) => o.value)).toEqual(['gemini-4-carbon', 'typesafeai-jev-1-14-0', 'claude-haiku-5-5'])
    const toggle = within(card).getByRole('switch', { name: 'Use the Text + Image model' })
    expect(toggle.getAttribute('aria-checked')).toBe('false')
    expect(within(card).getByText('Saved now; images are judged in a later update.')).toBeTruthy()

    const field = within(card).getByLabelText('Neon AI gateway API key') as HTMLInputElement
    expect(field.type).toBe('password')
    expect(field.autocomplete).toBe('off')
    expect(field.value).toBe('')
    expect(field.className).toContain('rounded-full')
    expect(within(neonKey(card)).getByTestId('key-status').textContent).toBe('Saved ••••1234 · database')
    expect(within(card).getAllByRole('button', { name: /^Clear the/ }).map((b) => b.getAttribute('aria-label'))).toEqual([
      'Clear the Neon AI gateway key',
    ])
    expect(within(card).queryByTestId('ai-not-configured')).toBeNull()
    expect(within(card).queryByTestId('ai-cipher-off')).toBeNull()
    expect(aiSave(card).disabled).toBe(true)
  })

  it('warns when AI is off, the Neon URL and cipher are missing and the key is unreadable', async () => {
    const base = aiSettings()
    aiGetHandler = () =>
      json(
        aiSettings({
          providerSource: 'default',
          modelSource: 'default',
          configured: false,
          cipherConfigured: false,
          updatedAt: null,
          updatedBy: null,
          providers: {
            ...base.providers,
            neon: providerStatus('typesafeai-jev-1-14-0', {
              baseUrlConfigured: false,
              key: { configured: false, source: 'none', last4: null, unreadable: true, updatedAt: '2026-11-18T00:00:00.000Z' },
            }),
          },
        }),
      )
    renderSettings()
    const card = await aiCard()
    expect(within(card).getByTestId('ai-status').textContent).toBe('AI calls off')
    expect(within(card).getByTestId('ai-not-configured').textContent).toBe(
      'AI calls are off until Neon AI gateway has an API key and NEON_AI_GATEWAY_BASE_URL is set on the backend. New comments stay visible meanwhile.',
    )
    expect(within(card).getByTestId('ai-cipher-off').textContent).toContain('key encryption is not configured')
    expect(within(card).getByTestId('ai-active').textContent).toBe('In use: Neon AI gateway default · typesafeai-jev-1-14-0 default')
    expect(within(neonKey(card)).getByTestId('key-unreadable').textContent).toContain("can't be decrypted")
    expect(within(neonKey(card)).getByTestId('neon-url-missing')).toBeTruthy()
    expect((within(card).getByLabelText('Neon AI gateway API key') as HTMLInputElement).disabled).toBe(true)
    // Clearing the unreadable DB key still works without the cipher.
    expect(within(card).getAllByRole('button', { name: /^Clear the/ })).toHaveLength(1)
  })

  it('saves both models and the switch with provider neon, updates the cache and the history', async () => {
    const saved = aiSettings({ model: 'gpt-oss-20b', textImageModel: 'gemini-4-carbon', textImageModelSource: 'db', textImageEnabled: true })
    let done = false
    aiPatchHandler = () => {
      done = true
      return json(saved)
    }
    aiGetHandler = () => json(done ? saved : aiSettings())
    const { queryClient } = renderSettings()
    const card = await aiCard()
    await waitFor(() => expect(aiCalls('GET', AI_AUDIT)).toHaveLength(1))

    // The switch alone is a change; toggling back is not.
    const toggle = within(card).getByRole('switch', { name: 'Use the Text + Image model' })
    fireEvent.click(toggle)
    expect(within(card).getByTestId('ai-unsaved')).toBeTruthy()
    expect(aiSave(card).disabled).toBe(false)
    fireEvent.click(toggle)
    expect(within(card).queryByTestId('ai-unsaved')).toBeNull()
    expect(aiSave(card).disabled).toBe(true)

    fireEvent.change(select(card, 'Text model'), { target: { value: 'gpt-oss-20b' } })
    fireEvent.change(select(card, 'Text + Image model'), { target: { value: 'gemini-4-carbon' } })
    fireEvent.click(toggle)
    expect(toggle.getAttribute('aria-checked')).toBe('true')
    fireEvent.click(aiSave(card))

    expect(await screen.findByText('AI settings saved.')).toBeTruthy()
    expect(aiCalls('PATCH', AI).map((c) => c.body)).toEqual([
      { provider: 'neon', model: 'gpt-oss-20b', textImageModel: 'gemini-4-carbon', textImageEnabled: true },
    ])
    expect(queryClient.getQueryData(AI_KEY_PATH)).toEqual(saved)
    await waitFor(() => expect(within(card).getByTestId('ai-active').textContent).toContain('gpt-oss-20b'))
    expect(select(card, 'Text model').value).toBe('gpt-oss-20b')
    expect(within(card).queryByTestId('ai-unsaved')).toBeNull()
    await waitFor(() => expect(aiCalls('GET', AI_AUDIT)).toHaveLength(2))
  })

  it('saves a typed Neon key alone and forgets it', async () => {
    const base = aiSettings()
    const saved = aiSettings({
      providers: {
        ...base.providers,
        neon: { ...base.providers.neon, key: { configured: true, source: 'db', last4: '5678', unreadable: false, updatedAt: '2026-11-19T09:00:00.000Z' } },
      },
    })
    aiPatchHandler = () => {
      aiGetHandler = () => json(saved)
      return json(saved)
    }
    const { queryClient } = renderSettings()
    const card = await aiCard()

    type(within(card).getByLabelText('Neon AI gateway API key'), `  ${KEY} `)
    expect(within(card).getByTestId('ai-unsaved')).toBeTruthy()
    fireEvent.click(aiSave(card))

    expect(await screen.findByText('AI settings saved.')).toBeTruthy()
    expect(aiCalls('PATCH', AI).map((c) => c.body)).toEqual([{ provider: 'neon', keys: { neon: KEY } }])
    await waitFor(() => expect(within(neonKey(card)).getByTestId('key-status').textContent).toBe('Saved ••••5678 · database'))
    expect((within(card).getByLabelText('Neon AI gateway API key') as HTMLInputElement).value).toBe('')

    // The key is nowhere: not in the DOM, the query cache or the mutation cache.
    expect(document.body.innerHTML).not.toContain(KEY)
    expect(JSON.stringify(queryClient.getQueryCache().getAll().map((q) => q.state.data))).not.toContain(KEY)
    await waitFor(() =>
      expect(JSON.stringify(queryClient.getMutationCache().getAll().map((m) => m.state.variables ?? null))).not.toContain(KEY),
    )
  })

  it('clears the Neon DB key only after confirming, and can undo before saving', async () => {
    const base = aiSettings()
    const cleared = aiSettings({
      configured: false,
      providers: {
        ...base.providers,
        neon: { ...base.providers.neon, key: { configured: false, source: 'none', last4: null, unreadable: false, updatedAt: null } },
      },
    })
    aiPatchHandler = () => {
      aiGetHandler = () => json(cleared)
      return json(cleared)
    }
    renderSettings()
    const card = await aiCard()
    const clearButton = () => within(card).getByRole('button', { name: 'Clear the Neon AI gateway key' })
    const dialogName = 'Clear the Neon AI gateway key?'

    fireEvent.click(clearButton())
    let dialog = await screen.findByRole('dialog', { name: dialogName })
    fireEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    expect(within(card).queryByTestId('key-clear-pending')).toBeNull()

    fireEvent.click(clearButton())
    dialog = await screen.findByRole('dialog', { name: dialogName })
    fireEvent.click(within(dialog).getByRole('button', { name: 'Clear key' }))
    expect(await within(card).findByTestId('key-clear-pending')).toBeTruthy()
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    fireEvent.click(within(neonKey(card)).getByRole('button', { name: 'Undo' }))
    expect(within(card).queryByTestId('key-clear-pending')).toBeNull()
    expect(aiSave(card).disabled).toBe(true)

    fireEvent.click(clearButton())
    fireEvent.click(within(await screen.findByRole('dialog', { name: dialogName })).getByRole('button', { name: 'Clear key' }))
    await within(card).findByTestId('key-clear-pending')
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    fireEvent.click(aiSave(card))
    await waitFor(() => expect(within(neonKey(card)).getByTestId('key-status').textContent).toBe('Not set'))
    expect(aiCalls('PATCH', AI).map((c) => c.body)).toEqual([{ provider: 'neon', keys: { neon: null } }])
  })

  it('a saved direct provider: one-line note, Save switches to Neon without blocking navigation', async () => {
    const base = aiSettings()
    const direct = aiSettings({
      provider: 'openai',
      model: 'gpt-4.1-mini',
      providers: { ...base.providers, neon: providerStatus('typesafeai-jev-1-14-0', { model: 'gpt-oss-20b', modelSource: 'env' }) },
    })
    aiGetHandler = () => json(direct)
    aiPatchHandler = () => {
      aiGetHandler = () => json(aiSettings({ model: 'gpt-oss-20b', modelSource: 'env' }))
      return json(aiSettings({ model: 'gpt-oss-20b', modelSource: 'env' }))
    }
    const { router } = renderSettings()
    const card = await aiCard()
    expect(within(card).getByTestId('ai-direct-provider').textContent).toBe(
      'OpenAI is saved as the provider. Saving switches to the Neon AI gateway.',
    )
    expect(select(card, 'Text model').value).toBe('gpt-oss-20b')
    expect(within(card).queryByTestId('ai-unsaved')).toBeNull()
    expect(aiSave(card).disabled).toBe(false)

    fireEvent.click(aiSave(card))
    await waitFor(() => expect(within(card).queryByTestId('ai-direct-provider')).toBeNull())
    expect(aiCalls('PATCH', AI).map((c) => c.body)).toEqual([{ provider: 'neon' }])
    expect(aiSave(card).disabled).toBe(true)

    act(() => void router.navigate({ to: '/admin/billing' }))
    await waitFor(() => expect(router.state.location.pathname).toBe('/admin/billing'))
  })

  it('keeps a saved model that is not in the catalog selectable', async () => {
    aiGetHandler = () => json(aiSettings({ model: 'my-env-model', modelSource: 'env' }))
    renderSettings()
    const text = select(await aiCard(), 'Text model')
    expect(text.value).toBe('my-env-model')
    expect(optionLabels(text).at(-1)).toBe('my-env-model · not in the list')
  })

  it('validates the key inline and sends nothing while invalid or unchanged', async () => {
    renderSettings()
    const card = await aiCard()
    const field = within(card).getByLabelText('Neon AI gateway API key')
    type(field, 'short')
    expect(within(neonKey(card)).getByText('A key is 8–500 characters.')).toBeTruthy()
    expect(aiSave(card).disabled).toBe(true)
    expect(within(card).getByRole('button', { name: 'Test connection' })).toHaveProperty('disabled', true)
    fireEvent.submit(aiSave(card).closest('form') as HTMLFormElement)
    type(field, '')
    expect(within(card).getByTestId('ai-save-error').textContent).toBe('No changes.')
    fireEvent.submit(aiSave(card).closest('form') as HTMLFormElement)
    expect(aiCalls('PATCH', AI)).toHaveLength(0)
  })

  it.each([
    ['UNKNOWN_AI_MODEL', 'model "gpt-oss-20b" is not in the Neon model catalog'],
    ['MODEL_NOT_IMAGE_CAPABLE', 'textImageModel "gpt-oss-20b" does not take images'],
  ])('shows the API message for 400 %s and keeps the draft', async (code, message) => {
    aiPatchHandler = () => json({ statusCode: 400, error: 'Bad Request', message, code }, 400)
    renderSettings()
    const card = await aiCard()
    fireEvent.change(select(card, 'Text model'), { target: { value: 'gpt-oss-20b' } })
    fireEvent.click(aiSave(card))
    const error = await within(card).findByRole('alert')
    expect(error.textContent).toBe(message)
    expect(select(card, 'Text model').value).toBe('gpt-oss-20b')
    expect(aiCalls('PATCH', AI).map((c) => c.body)).toEqual([{ provider: 'neon', model: 'gpt-oss-20b' }])
  })

  it('maps 503 KEY_ENCRYPTION_NOT_CONFIGURED to the encryption message', async () => {
    aiPatchHandler = () =>
      json(
        {
          statusCode: 503,
          error: 'Service Unavailable',
          message: 'API keys cannot be saved: key encryption is not configured (TOKEN_ENCRYPTION_KEY)',
          code: 'KEY_ENCRYPTION_NOT_CONFIGURED',
        },
        503,
      )
    renderSettings()
    const card = await aiCard()
    type(within(card).getByLabelText('Neon AI gateway API key'), KEY)
    fireEvent.click(aiSave(card))
    const error = await within(card).findByRole('alert')
    expect(error.textContent).toContain("API keys can't be saved here: key encryption is not configured")
    // The draft stays (still dirty); the settings are refetched to pick up cipherConfigured.
    expect((within(card).getByLabelText('Neon AI gateway API key') as HTMLInputElement).value).toBe(KEY)
    await waitFor(() => expect(aiCalls('GET', AI)).toHaveLength(2))
  })

  it('Test connection sends the draft Text model + key and shows ok + latency without saving', async () => {
    const ok: AiConnectionTestResult = { ok: true, provider: 'neon', model: 'claude-haiku-5-5', latencyMs: 412 }
    aiTestHandler = () => json(ok)
    renderSettings()
    const card = await aiCard()
    fireEvent.change(select(card, 'Text model'), { target: { value: 'claude-haiku-5-5' } })
    type(within(card).getByLabelText('Neon AI gateway API key'), KEY)
    fireEvent.click(within(card).getByRole('button', { name: 'Test connection' }))

    const result = await within(card).findByTestId('ai-test-result')
    await waitFor(() => expect(result.textContent).toBe('Connected · Neon AI gateway · claude-haiku-5-5 · 412 ms'))
    expect(aiCalls('POST', AI_TEST).map((c) => c.body)).toEqual([{ model: 'claude-haiku-5-5', apiKey: KEY }])
    expect(aiCalls('PATCH', AI)).toHaveLength(0)
    expect((within(card).getByLabelText('Neon AI gateway API key') as HTMLInputElement).value).toBe(KEY)
    expect(within(card).getByTestId('ai-unsaved')).toBeTruthy()
  })

  it('Test connection shows the failure kind and the scrubbed provider message', async () => {
    aiTestHandler = () =>
      json({
        ok: false,
        kind: 'auth',
        latencyMs: 230,
        provider: 'neon',
        model: 'typesafeai-jev-1-14-0',
        message: 'Invalid token: neon-***',
      } satisfies AiConnectionTestResult)
    renderSettings()
    const card = await aiCard()
    fireEvent.click(within(card).getByRole('button', { name: 'Test connection' }))
    const result = await within(card).findByTestId('ai-test-kind')
    expect(result.textContent).toBe('The API key was rejected. Check that it is correct and still active.')
    expect(within(card).getByTestId('ai-test-message').textContent).toBe('Invalid token: neon-***')
    expect(within(card).getByTestId('ai-test-result').textContent).toContain(
      'Connection failed · Neon AI gateway · typesafeai-jev-1-14-0 · 230 ms',
    )
    expect(aiCalls('POST', AI_TEST).map((c) => c.body)).toEqual([{}])
  })

  it('asks before leaving with an unsaved AI draft (one dialog for plans and AI)', async () => {
    const { router } = renderSettings()
    const ai = await aiCard()
    fireEvent.click(within(ai).getByRole('switch', { name: 'Use the Text + Image model' }))

    act(() => void router.navigate({ to: '/admin/billing' }))
    let dialog = await screen.findByRole('dialog', { name: 'Leave without saving?' })
    expect(within(dialog).getByText('The AI provider settings have unsaved changes. They will be lost.')).toBeTruthy()
    fireEvent.click(within(dialog).getByRole('button', { name: 'Stay' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    expect(within(ai).getByRole('switch', { name: 'Use the Text + Image model' }).getAttribute('aria-checked')).toBe('true')

    type(input(await card('Starter'), 'Monthly price'), '599')
    act(() => void router.navigate({ to: '/admin/billing' }))
    dialog = await screen.findByRole('dialog', { name: 'Leave without saving?' })
    expect(within(dialog).getAllByRole('heading')).toHaveLength(1)
    expect(within(dialog).getByText('One plan and the AI provider settings have unsaved changes. They will be lost.')).toBeTruthy()
    fireEvent.click(within(dialog).getByRole('button', { name: 'Discard changes' }))
    await waitFor(() => expect(router.state.location.pathname).toBe('/admin/billing'))
  })

  it('shows the error state and recovers with Try again', async () => {
    aiGetHandler = () => json({ statusCode: 500, message: 'Settings store down' }, 500)
    renderSettings()
    const region = await screen.findByRole('region', { name: 'AI provider' })
    const alert = await within(region).findByRole('alert')
    expect(within(alert).getByText("Couldn't load the AI settings")).toBeTruthy()
    expect(within(alert).getByText('Settings store down')).toBeTruthy()
    aiGetHandler = () => json(aiSettings())
    fireEvent.click(within(alert).getByRole('button', { name: 'Try again' }))
    expect(await aiCard()).toBeTruthy()
  })
})

describe('/admin/settings AI settings history', () => {
  function history() {
    return screen.findByRole('region', { name: 'AI settings history' })
  }
  function aiAuditEntry(n: number, patch: Partial<AiSettingsAuditEntry> = {}): AiSettingsAuditEntry {
    return {
      id: `019a0000-0000-7000-a000-${String(n).padStart(12, '0')}`,
      field: 'model',
      before: `model-${n}`,
      after: `model-${n + 1}`,
      admin: rootAdmin,
      ip: '203.0.113.7',
      userAgent: 'Mozilla/5.0',
      createdAt: '2026-11-19T06:00:00.000Z',
      ...patch,
    }
  }
  function aiAuditPage(items: AiSettingsAuditEntry[], url: URL, total = items.length): AiSettingsAuditList {
    return { items, total, skip: Number(url.searchParams.get('skip')), take: Number(url.searchParams.get('take')) }
  }

  it('lists field, before → after, admin and time with readable values', async () => {
    aiAuditHandler = (url) =>
      json(
        aiAuditPage(
          [
            aiAuditEntry(3, { field: 'provider', before: null, after: 'anthropic' }),
            aiAuditEntry(2, { field: 'model', before: 'gpt-4.1-mini', after: null }),
            aiAuditEntry(1, { field: 'key.openai', before: 'set', after: 'cleared', admin: { id: 'u2', name: ' ', email: 'ops@shield.bd' }, ip: null }),
            aiAuditEntry(0, { field: 'key.neon', before: null, after: 'set' }),
            aiAuditEntry(5, { field: 'text_image_model', before: null, after: 'gemini-4-carbon' }),
            aiAuditEntry(6, { field: 'text_image_enabled', before: 'false', after: 'true' }),
          ],
          url,
        ),
      )
    renderSettings()
    const panel = await history()
    const entries = await within(panel).findAllByTestId('ai-audit-entry')
    expect(
      entries.map((e) => [
        within(e).getByTestId('ai-audit-field').textContent,
        within(e).getByTestId('ai-audit-before').textContent,
        within(e).getByTestId('ai-audit-after').textContent,
      ]),
    ).toEqual([
      ['Provider', '.env / default', 'Anthropic'],
      ['Text model', 'gpt-4.1-mini', '.env / default'],
      ['OpenAI API key', 'Set', 'Cleared'],
      ['Neon AI gateway API key', 'Not set', 'Set'],
      ['Text + Image model', 'default', 'gemini-4-carbon'],
      ['Text + Image switch', 'Off', 'On'],
    ])
    const [first, , third] = entries as [HTMLElement, HTMLElement, HTMLElement]
    expect(first.querySelector('time')?.textContent).toBe('19 Nov 2026, 12:00')
    expect(first.textContent).toContain('by Root Admin root@shield.bd · IP 203.0.113.7')
    expect(third.textContent).toContain('by ops@shield.bd ops@shield.bd')
    expect(within(panel).getByText('1–6 of 6 changes')).toBeTruthy()
  })

  it('pages 20 at a time and shows the empty state', async () => {
    aiAuditHandler = (url) => {
      const skip = Number(url.searchParams.get('skip'))
      return json(aiAuditPage(Array.from({ length: Math.min(20, 25 - skip) }, (_, i) => aiAuditEntry(skip + i)), url, 25))
    }
    renderSettings()
    const panel = await history()
    expect(await within(panel).findAllByTestId('ai-audit-entry')).toHaveLength(20)
    const nav = within(panel).getByRole('navigation', { name: 'AI settings history pages' })
    expect(within(nav).getByText('1–20 of 25 changes')).toBeTruthy()
    fireEvent.click(within(nav).getByRole('button', { name: 'Next page' }))
    expect(await within(panel).findByText('21–25 of 25 changes')).toBeTruthy()
    expect(within(panel).getAllByTestId('ai-audit-entry')).toHaveLength(5)
    expect(within(nav).getByRole('button', { name: 'Next page' })).toHaveProperty('disabled', true)
    const queries = fetchMock.mock.calls
      .map(([u]) => new URL(u, 'http://admin.localhost'))
      .filter((u) => u.pathname === AI_AUDIT)
      .map((u) => Object.fromEntries(u.searchParams))
    expect(queries).toEqual([
      { skip: '0', take: '20' },
      { skip: '20', take: '20' },
    ])
    // The plan history panel is separate and still there.
    expect(screen.getByRole('region', { name: 'Change history' })).toBeTruthy()
  })

  it('shows the empty state', async () => {
    renderSettings()
    const panel = await history()
    expect(await within(panel).findByRole('heading', { name: 'No AI settings changes yet' })).toBeTruthy()
    expect(within(panel).queryByRole('navigation')).toBeNull()
  })
})
