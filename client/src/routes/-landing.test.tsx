import { QueryClientProvider, type QueryClient } from '@tanstack/react-query'
import { createMemoryHistory, createRootRouteWithContext, createRoute, createRouter, Outlet, RouterProvider } from '@tanstack/react-router'
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Language } from '@/lib/language'
import { landingHeaders, loadLanding } from '@/lib/landing'
import { createQueryClient } from '@/lib/query-client'
import { Route as BnRoute } from '@/routes/bn'
import { Route as IndexRoute } from '@/routes/index'
import { createLanguageStore, LanguageStoreContext } from '@/stores/language-store'
import { useUiStore } from '@/stores/ui-store'
import { stubAppGlobals } from '@/test/app-routes'
import { callsTo, fetchMock, json, mockApi } from '@/test/auth-routes'
import { GROWTH, PRO, plansResponse, STARTER } from '@/test/plans-fixtures'

// app-routes pulls in the session server fn.
vi.mock('@/server/session', () => ({ getServerSession: vi.fn() }))
// The server-render plans fetch needs the Start compiler; the browser path (jsdom) never calls it.
vi.mock('@/server/plans', () => ({
  getServerPlans: vi.fn(() => {
    throw new Error('server plans fetch must not run in the browser')
  }),
}))
vi.mock('@/lib/request-context', () => ({ getSiteOrigin: () => 'http://app.test' }))
// Vitest resolves number-flow's non-browser build, whose element never upgrades; render the formatted text instead.
vi.mock('@number-flow/react', () => ({
  default: ({ value, locales, prefix = '', ...rest }: { value: number; locales: string; prefix?: string }) => (
    <span {...rest}>{prefix + new Intl.NumberFormat(locales).format(value)}</span>
  ),
}))

const PLANS = '/api/plans'

/** The real `/` + `/bn` file routes under a bare root (the generated tree pulls in Start server fns). */
function renderLanding(language: Language) {
  const rootRoute = createRootRouteWithContext<{ queryClient: QueryClient }>()({ component: Outlet })
  const stub = (path: string, text: string) => createRoute({ getParentRoute: () => rootRoute, path, component: () => <p>{text}</p> })
  const routeTree = rootRoute.addChildren([
    IndexRoute.update({ id: '/', path: '/', getParentRoute: () => rootRoute } as never),
    BnRoute.update({ id: '/bn', path: '/bn', getParentRoute: () => rootRoute } as never),
    stub('/register', 'Register stub'),
    stub('/login', 'Login stub'),
  ])
  const queryClient = createQueryClient()
  const path = language === 'bn' ? '/bn' : '/'
  const router = createRouter({ routeTree, history: createMemoryHistory({ initialEntries: [path] }), context: { queryClient } })
  render(
    <LanguageStoreContext value={createLanguageStore(language)}>
      <QueryClientProvider client={queryClient}>
        <RouterProvider router={router} />
      </QueryClientProvider>
    </LanguageStoreContext>,
  )
  return { router }
}

const copy = {
  en: {
    h1: /^Stop scam comments from stealing your ad sales ?— for F-commerce shops in Bangladesh$/, // sr-only audience line (jsdom drops the space)
    sections: ['What are bad comments costing your ads?', 'How do I set it up?', 'Why not just hide them yourself?', 'How much does it cost?', 'Questions, answered', 'Protect your next ad before the scammers find it'],
    login: 'Log in',
    themeDark: 'Switch to dark theme',
    themeLight: 'Switch to light theme',
    themeSystem: 'Use system theme',
    cta: 'Start your free 7-day trial',
    ctaShort: 'Start free trial',
    ctaNote: 'No payment needed',
    noTrialCta: 'Create your free account',
    noTrialShort: 'Sign up free',
    noTrialNote: 'Pay only when you choose a plan',
    priceLine: 'Plans from ৳499/month',
    example: 'Example: how ShieldComment sorts ad comments',
    ourCost: 'From ৳499/month',
    ourCostFallback: 'Plans in Taka',
    agency: 'Running ads for several brands? The Pro plan covers 25 Pages and 10 team seats, with white-label reports.',
    starterRows: ['1 Facebook & Instagram Page', '2,500 comments scanned a month', '1 team seat', '1 workspace', 'Bangla, Banglish & English AI filter', 'Priority support & API webhooks'],
    trial: 'Start free 7-day trial',
    trialNote: '300 comments included. No payment needed.',
    discount: '50% off',
    save: 'Save up to 10%',
    growthMonthly: '৳1,249',
    growthYearlyAlt: 'or ৳2,249/month billed yearly (৳26,988)',
    growthMonthlyAlt: 'or ৳1,249/month billed monthly',
    chooseGrowth: 'Choose Growth',
    choosePro: 'Choose Pro',
    yearly: 'Bill yearly',
    seePlans: 'See plans',
    spend: '৳50,000',
    sales: '৳12,000',
    salesAfter: '৳24,000',
    salesLost: '৳54,000',
    salesStarter: '৳13,500',
    planGroup: 'Plan',
    spendLabel: 'Monthly ad spend',
    lostLabel: 'Lost to bad comments',
    faq: 'How do I pay?',
  },
  bn: {
    h1: /^স্ক্যাম কমেন্টে আর অ্যাডের সেল হারাবেন না ?— বাংলাদেশের এফ-কমার্স দোকানের জন্য$/,
    sections: ['খারাপ কমেন্টে আপনার অ্যাডের কত ক্ষতি হচ্ছে?', 'কীভাবে চালু করব?', 'নিজে হাতে লুকালেই তো হয়?', 'খরচ কত?', 'আপনার প্রশ্নের উত্তর', 'স্ক্যামাররা খুঁজে পাওয়ার আগেই পরের অ্যাড সুরক্ষিত করুন'],
    login: 'লগ ইন',
    themeDark: 'ডার্ক থিমে যান',
    themeLight: 'লাইট থিমে যান',
    themeSystem: 'সিস্টেম থিম ব্যবহার করুন',
    cta: '৭ দিনের ফ্রি ট্রায়াল শুরু করুন',
    ctaShort: 'ফ্রি ট্রায়াল শুরু করুন',
    ctaNote: 'কোনো পেমেন্ট লাগবে না',
    noTrialCta: 'ফ্রি অ্যাকাউন্ট খুলুন',
    noTrialShort: 'ফ্রি সাইন আপ',
    noTrialNote: 'প্ল্যান বেছে নিলে তবেই পেমেন্ট',
    priceLine: 'প্ল্যান ৳৪৯৯/মাস থেকে',
    example: 'উদাহরণ: ShieldComment কীভাবে অ্যাডের কমেন্ট বাছাই করে',
    ourCost: '৳৪৯৯/মাস থেকে',
    ourCostFallback: 'টাকায় প্ল্যান',
    agency: 'একাধিক ব্র্যান্ডের অ্যাড চালান? Pro প্ল্যানে ২৫টি পেজ ও ১০ জন টিম সদস্য, সাথে হোয়াইট-লেবেল রিপোর্ট।',
    starterRows: ['১টি ফেসবুক ও ইনস্টাগ্রাম পেজ', 'মাসে ২,৫০০টি কমেন্ট যাচাই', '১টি টিম সিট', '১টি ওয়ার্কস্পেস', 'বাংলা, বাংলিশ ও ইংরেজি এআই ফিল্টার', 'অগ্রাধিকার সাপোর্ট ও API ওয়েবহুক'],
    trial: '৭ দিনের ফ্রি ট্রায়াল শুরু করুন',
    trialNote: '৩০০টি কমেন্ট সহ। কোনো পেমেন্ট লাগবে না।',
    discount: '৫০% ছাড়',
    save: '১০% পর্যন্ত সাশ্রয়',
    growthMonthly: '৳১,২৪৯',
    growthYearlyAlt: 'অথবা বার্ষিক বিলে ৳২,২৪৯/মাস (৳২৬,৯৮৮)',
    growthMonthlyAlt: 'অথবা মাসিক বিলে ৳১,২৪৯/মাস',
    chooseGrowth: 'Growth বেছে নিন',
    choosePro: 'Pro বেছে নিন',
    yearly: 'বার্ষিক বিল',
    seePlans: 'প্ল্যান দেখুন',
    spend: '৳50,000', // NumberFlow shows English digits in both languages
    sales: '৳১২,০০০',
    salesAfter: '৳২৪,০০০',
    salesLost: '৳৫৪,০০০',
    salesStarter: '৳১৩,৫০০',
    planGroup: 'প্ল্যান',
    spendLabel: 'মাসিক অ্যাড খরচ',
    lostLabel: 'খারাপ কমেন্টে হারায়',
    faq: 'কীভাবে পেমেন্ট করব?',
  },
} as const

const href = (name: string) => screen.getByRole('link', { name }).getAttribute('href')
const card = (name: string) => {
  const found = screen.getAllByTestId('plan-card').find((item) => within(item).queryByRole('heading', { name }))
  if (!found) throw new Error(`no card ${name}`)
  return found
}

const LEGAL_LINKS = {
  en: { privacy: ['Privacy Policy', '/privacy'], terms: ['Terms of Service', '/terms'], refund: ['Refund Policy', '/refund-policy'] },
  bn: { privacy: ['প্রাইভেসি পলিসি', '/bn/privacy'], terms: ['সেবার শর্তাবলি', '/bn/terms'], refund: ['রিফান্ড পলিসি', '/bn/refund-policy'] },
} as const

beforeEach(() => {
  fetchMock.mockReset()
  vi.stubGlobal('fetch', fetchMock)
  stubAppGlobals() // the Animate UI switch reads matchMedia
})
afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

describe.each(['en', 'bn'] as const)('landing (%s)', (language) => {
  const t = copy[language]

  it('renders the H1 and every section heading, plans fetched once', async () => {
    mockApi({ [PLANS]: () => json(200, plansResponse()) })
    renderLanding(language)

    expect(await screen.findByRole('heading', { level: 1, name: t.h1 })).toBeTruthy()
    for (const title of t.sections) expect(screen.getByRole('heading', { level: 2, name: title })).toBeTruthy()
    expect(await screen.findAllByTestId('plan-card')).toHaveLength(3)
    expect(screen.getAllByRole('heading', { level: 3, name: /^(Starter|Growth|Pro)$/ })).toHaveLength(3)
    expect(document.querySelectorAll('#faq h3 > button')).toHaveLength(10)
    expect(screen.getByText(t.faq)).toBeTruthy()
    expect(callsTo(PLANS)).toHaveLength(1)
  })

  it('navbar: EN | বাং links, theme toggle, outline Log in, default trial CTA', async () => {
    mockApi({ [PLANS]: () => json(200, plansResponse()) })
    renderLanding(language)
    await screen.findByRole('heading', { level: 1 })

    expect(href('EN')).toBe('/')
    expect(href('বাং')).toBe('/bn')
    expect(screen.getByRole('link', { name: language === 'en' ? 'EN' : 'বাং' }).getAttribute('aria-current')).toBe('page')
    expect(screen.getByRole('link', { name: language === 'en' ? 'বাং' : 'EN' }).getAttribute('aria-current')).toBeNull()
    const login = screen.getAllByRole('link', { name: t.login })[0]
    expect(login?.getAttribute('href')).toBe('/login')
    expect(login?.getAttribute('data-variant')).toBe('outline')
    const nav = await screen.findByRole('link', { name: t.ctaShort })
    expect(nav.getAttribute('href')).toBe('/register')
    expect(nav.getAttribute('data-cta')).toBe('nav')
    expect(nav.getAttribute('data-variant')).toBe('default')
    // Theme toggle: same UI store as the app's top bar.
    useUiStore.setState({ theme: 'light' })
    fireEvent.click(await screen.findByRole('button', { name: t.themeDark }))
    expect(useUiStore.getState().theme).toBe('dark')
    fireEvent.click(await screen.findByRole('button', { name: t.themeSystem }))
    expect(useUiStore.getState().theme).toBe('system')
    fireEvent.click(await screen.findByRole('button', { name: t.themeLight }))
    expect(useUiStore.getState().theme).toBe('light')
  })

  it('hero: centred CTA with its note, price line, payment logos, Example moderation flow in the browser window', async () => {
    mockApi({ [PLANS]: () => json(200, plansResponse()) })
    renderLanding(language)
    const hero = await screen.findByRole('region', { name: t.h1 })
    const cta = await within(hero).findByRole('link', { name: t.cta })
    expect(cta.getAttribute('href')).toBe('/register')
    expect(cta.getAttribute('data-cta')).toBe('hero-primary')
    expect(hero.querySelectorAll('[data-variant="default"]')).toHaveLength(1)
    expect(hero.querySelectorAll('[data-slot="button"]')).toHaveLength(1)
    expect(within(hero).getByText(t.ctaNote)).toBeTruthy()
    expect(within(hero).getByText(t.priceLine)).toBeTruthy()
    const payments = within(hero).getByTestId('payment-methods')
    for (const logo of ['bKash', 'Visa', 'Mastercard']) expect(within(payments).getByRole('img', { name: logo })).toBeTruthy()
    expect(within(payments).getByText('Nagad')).toBeTruthy() // text chip until its logo file is supplied
    expect(within(hero).getByRole('img', { name: 'SSLCommerz' })).toBeTruthy()
    const figure = within(hero).getByRole('figure', { name: t.example })
    expect(within(figure).getByText(language === 'en' ? 'Example' : 'উদাহরণ')).toBeTruthy()
    expect(within(figure).queryByText(/live|লাইভ/i)).toBeNull()
    for (const panel of [/Moderation rules|মডারেশন নিয়ম/, /^Auto-reply$|^অটো-রিপ্লাই$/]) expect(within(figure).getByText(panel)).toBeTruthy()
  })

  it('CTAs: same trial label in hero, how-it-works and the closing band; every touchpoint tagged', async () => {
    mockApi({ [PLANS]: () => json(200, plansResponse()) })
    renderLanding(language)
    await screen.findAllByTestId('plan-card')
    const primaries = screen.getAllByRole('link', { name: t.cta })
    // bn: the Starter card's own trial button reads the same, so it's filtered out here.
    expect(primaries.map((link) => link.getAttribute('data-cta')).filter((tag) => !tag?.startsWith('plan-'))).toEqual(['hero-primary', 'how-primary', 'footer-primary'])
    for (const link of primaries) expect(link.getAttribute('href')).toBe('/register')
    const tags = [...document.querySelectorAll('[data-cta]')].map((el) => el.getAttribute('data-cta'))
    for (const tag of ['nav', 'hero-primary', 'how-primary', 'plan-starter', 'plan-growth', 'plan-pro', 'agency-link', 'footer-primary', 'sticky-mobile']) {
      expect(tags).toContain(tag)
    }
    // The closing band is a glass card like the sections above.
    expect(screen.getByRole('heading', { level: 2, name: t.sections[5] }).closest('[data-testid="closing-band"].glass')).toBeTruthy()
  })

  it('mobile bar: Log in always reachable; its trial CTA starts hidden and inert (no second primary in the first viewport)', async () => {
    mockApi({ [PLANS]: () => json(200, plansResponse()) })
    renderLanding(language)
    await screen.findAllByTestId('plan-card')
    const bar = screen.getByTestId('mobile-bar')
    const login = within(bar).getByRole('link', { name: t.login })
    expect(login.getAttribute('href')).toBe('/login')
    expect(login.getAttribute('data-variant')).toBe('outline')
    expect(login.closest('[inert]')).toBeNull()
    const sticky = bar.querySelector('[data-cta="sticky-mobile"]')
    expect(sticky?.textContent).toBe(t.ctaShort)
    expect(sticky?.closest('[inert]')?.getAttribute('aria-hidden')).toBe('true')
  })

  it('no live trial: the account label, the pay-later note and the sign-up short label', async () => {
    mockApi({ [PLANS]: () => json(200, plansResponse({ items: [{ ...STARTER, trial: null }, GROWTH, PRO] })) })
    renderLanding(language)
    await screen.findAllByTestId('plan-card')
    expect(screen.getAllByRole('link', { name: t.noTrialCta })).toHaveLength(3)
    expect(screen.getAllByText(t.noTrialNote)).toHaveLength(3)
    expect(screen.getByRole('link', { name: t.noTrialShort }).getAttribute('data-cta')).toBe('nav')
    expect(screen.queryByRole('link', { name: t.cta })).toBeNull()
  })

  it('comparison: four options, ShieldComment last with the live entry price', async () => {
    mockApi({ [PLANS]: () => json(200, plansResponse()) })
    renderLanding(language)
    await screen.findAllByTestId('plan-card')
    const options = within(screen.getByTestId('comparison')).getAllByRole('heading', { level: 3 })
    expect(options).toHaveLength(4)
    expect(options[3]?.textContent).toBe('ShieldComment')
    expect(within(screen.getByTestId('comparison')).getByText(t.ourCost)).toBeTruthy()
  })

  it('agency line: the white-label plan with the most Pages; omitted when none qualifies', async () => {
    mockApi({ [PLANS]: () => json(200, plansResponse()) })
    renderLanding(language)
    const line = await screen.findByTestId('agency-line')
    expect(line.textContent?.startsWith(t.agency)).toBe(true)
    const link = within(line).getByRole('link', { name: t.choosePro })
    expect(link.getAttribute('href')).toBe('/register?plan=pro&interval=month')
    expect(link.getAttribute('data-cta')).toBe('agency-link')
    cleanup()

    const noWhiteLabel = { ...PRO, features: { ...PRO.features, whiteLabelReports: false } }
    mockApi({ [PLANS]: () => json(200, plansResponse({ items: [STARTER, GROWTH, noWhiteLabel] })) })
    renderLanding(language)
    await screen.findAllByTestId('plan-card')
    expect(screen.queryByTestId('agency-line')).toBeNull()
  })

  it('footer links the legal pages in the page language (M9-T7)', async () => {
    mockApi({ [PLANS]: () => json(200, plansResponse()) })
    renderLanding(language)
    await screen.findByRole('heading', { level: 1 })
    const nav = screen.getByRole('navigation', { name: language === 'en' ? 'Legal' : 'আইনি তথ্য' })
    expect(nav.closest('footer')).toBeTruthy()
    for (const [name, path] of Object.values(LEGAL_LINKS[language])) expect(within(nav).getByRole('link', { name }).getAttribute('href')).toBe(path)
  })

  it('pricing: 11 rows per card, highlighted card, trial + discount text, both prices without JS', async () => {
    mockApi({ [PLANS]: () => json(200, plansResponse()) })
    renderLanding(language)
    await screen.findAllByTestId('plan-card')

    for (const item of screen.getAllByTestId('plan-card')) expect(within(item).getAllByRole('listitem')).toHaveLength(11)
    for (const row of t.starterRows) expect(within(card('Starter')).getByText(row)).toBeTruthy()
    expect(card('Growth').getAttribute('data-highlighted')).toBe('true')
    expect(card('Starter').getAttribute('data-highlighted')).toBeNull()
    // Billing's look: one section holds the cards; only the popular plan glows (pink), none is blue (no running plan here).
    expect(new Set(screen.getAllByTestId('plan-card').map((item) => item.parentElement))).toHaveLength(1)
    expect(card('Growth').querySelector('[data-popular="true"]')).toBeTruthy()
    expect(document.querySelectorAll('[data-testid="plan-card"] [data-selected="true"]:not([data-popular])')).toHaveLength(0)
    expect(screen.getByText(t.save)).toBeTruthy()
    expect(within(card('Growth')).getByText(t.discount)).toBeTruthy()
    expect(within(card('Growth')).getByText(t.growthMonthly)).toBeTruthy()
    expect(within(card('Growth')).getByTestId('other-interval-price').textContent).toBe(t.growthYearlyAlt)
    expect(within(card('Pro')).queryByTestId('other-interval-price')).toBeNull() // no yearly price
    expect(within(card('Starter')).getByRole('link', { name: t.trial }).getAttribute('href')).toBe('/register')
    expect(within(card('Starter')).getByText(t.trialNote)).toBeTruthy()
    // D11 hrefs, no-JS default month; the highlighted plan gets the primary button.
    expect(href(t.chooseGrowth)).toBe('/register?plan=growth&interval=month')
    expect(within(card('Pro')).getByRole('link', { name: t.choosePro }).getAttribute('href')).toBe('/register?plan=pro&interval=month')
    expect(screen.getByRole('link', { name: t.chooseGrowth }).getAttribute('data-variant')).toBe('secondary')
    expect(within(card('Pro')).getByRole('link', { name: t.choosePro }).getAttribute('data-variant')).toBe('outline')
  })

  it('interval switch changes the prices and the Choose hrefs', async () => {
    mockApi({ [PLANS]: () => json(200, plansResponse()) })
    renderLanding(language)
    await screen.findAllByTestId('plan-card')

    fireEvent.click(screen.getByRole('switch', { name: t.yearly }))
    await waitFor(() => expect(href(t.chooseGrowth)).toBe('/register?plan=growth&interval=year'))
    expect(within(card('Pro')).getByRole('link', { name: t.choosePro }).getAttribute('href')).toBe('/register?plan=pro&interval=month') // monthly only
    expect(within(card('Growth')).getByTestId('other-interval-price').textContent).toBe(t.growthMonthlyAlt)
    expect(within(card('Starter')).getByRole('link', { name: t.trial }).getAttribute('href')).toBe('/register')
    expect(callsTo(PLANS)).toHaveLength(1)
  })

  it.each([
    ['500', () => json(500, { statusCode: 500, message: 'Internal server error' })],
    ['network', (): Response => {
      throw new TypeError('Failed to fetch')
    }],
  ] as const)('plans API %s: the page renders with a See plans link', async (_name, failure) => {
    mockApi({ [PLANS]: failure })
    renderLanding(language)

    expect(await screen.findByRole('heading', { level: 1, name: t.h1 })).toBeTruthy()
    const fallback = await screen.findByTestId('pricing-fallback')
    expect(within(fallback).getByRole('link', { name: t.seePlans }).getAttribute('href')).toBe('/register')
    expect(screen.queryAllByTestId('plan-card')).toHaveLength(0)
    expect(screen.getByRole('heading', { level: 2, name: t.sections[3] })).toBeTruthy()
    // No plans: the no-trial labels, no price line, no agency line, the comparison says "Plans in Taka".
    expect(screen.getAllByRole('link', { name: t.noTrialCta })).toHaveLength(3)
    expect(screen.queryByText(t.priceLine)).toBeNull()
    expect(screen.queryByTestId('agency-line')).toBeNull()
    expect(within(screen.getByTestId('comparison')).getByText(t.ourCostFallback)).toBeTruthy()
  })

  it('ROAS calculator updates the protected sales', async () => {
    mockApi({ [PLANS]: () => json(200, plansResponse()) })
    renderLanding(language)
    await screen.findByRole('heading', { level: 1 })

    expect(screen.getByTestId('ad-spend').textContent).toBe(t.spend)
    expect(screen.getByTestId('protected-sales').textContent).toBe(t.sales)
    fireEvent.keyDown(screen.getByRole('slider', { name: t.spendLabel }), { key: 'PageUp' }) // +10 steps: ৳50,000 → ৳100,000
    expect(screen.getByTestId('protected-sales').textContent).toBe(t.salesAfter)
    fireEvent.keyDown(screen.getByRole('slider', { name: t.lostLabel }), { key: 'PageUp' }) // +10 steps: 8% → 18%
    expect(screen.getByTestId('protected-sales').textContent).toBe(t.salesLost)
    // Growth (highlighted) covers ~10,000 comments; Starter's 2,500 checks a quarter of them.
    const plans = await screen.findByRole('radiogroup', { name: t.planGroup })
    expect(within(plans).getByRole('radio', { name: 'Growth' }).getAttribute('aria-checked')).toBe('true')
    fireEvent.click(within(plans).getByRole('radio', { name: 'Starter' }))
    expect(screen.getByTestId('protected-sales').textContent).toBe(t.salesStarter)
  })
})

describe('landing loader', () => {
  it('reports a failed plans fetch so the HTML is not cached', async () => {
    mockApi({ [PLANS]: () => json(503, { statusCode: 503, message: 'down' }) })
    const data = await loadLanding(createQueryClient())
    expect(data).toEqual({ origin: 'http://app.test', plansLoaded: false, lowestPriceBdt: null })
    expect(landingHeaders(data)).toEqual({ 'Cache-Control': 'no-store' })
    expect(callsTo(PLANS)).toHaveLength(1) // no retry
  })

  it('caches the plans for the page on success, default headers', async () => {
    mockApi({ [PLANS]: () => json(200, plansResponse()) })
    const queryClient = createQueryClient()
    const data = await loadLanding(queryClient)
    expect(data.plansLoaded).toBe(true)
    expect(data.lowestPriceBdt).toBe(499) // cheapest live monthly price in the fixture (Starter)
    expect(landingHeaders(data)).toBeUndefined()
    expect(queryClient.getQueryData(['plans'])).toEqual(plansResponse())
  })

  it.each([
    ['/', IndexRoute, 'http://app.test/'],
    ['/bn', BnRoute, 'http://app.test/bn'],
  ] as const)('%s head() carries the JSON-LD offer from the loader, none after a failed fetch', async (_path, route, url) => {
    mockApi({ [PLANS]: () => json(200, plansResponse()) })
    const loaderData = await loadLanding(createQueryClient())
    const head = (data: typeof loaderData) => route.options.head?.({ loaderData: data } as never) as { meta: Record<string, unknown>[] }
    const app = (data: typeof loaderData) => head(data).meta.find((m) => 'script:ld+json' in m)?.['script:ld+json'] as Record<string, unknown>
    expect(app(loaderData).offers).toMatchObject({ price: 499, priceCurrency: 'BDT', url: `${url}#pricing` })
    expect(app({ ...loaderData, plansLoaded: false, lowestPriceBdt: null })).not.toHaveProperty('offers')
  })

  it.each([
    ['/', IndexRoute, 1],
    ['/bn', BnRoute, 2],
  ] as const)('%s head() preloads only its own font files (Bengali on /bn only)', async (_path, route, count) => {
    mockApi({ [PLANS]: () => json(200, plansResponse()) })
    const loaderData = await loadLanding(createQueryClient())
    const head = route.options.head?.({ loaderData } as never) as { links: { rel: string; href: string; as?: string }[] }
    const links = head.links
    const fonts = links.filter((link) => link.rel === 'preload' && link.as === 'font')
    expect(fonts).toHaveLength(count)
    expect(fonts.some((link) => link.href.includes('noto-sans-bengali'))).toBe(count === 2)
  })
})
