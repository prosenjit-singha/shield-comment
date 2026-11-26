import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { BillingSummary } from '@/lib/billing-summary'
import { billingSummary, PAGES, pagesApi, renderAppRoute, SESSION, stubAppGlobals, SUMMARY, teamApi } from '@/test/app-routes'
import { callsTo, fetchMock, json, mockApi } from '@/test/auth-routes'
import { plansResponse } from '@/test/plans-fixtures'

// The server-render session function needs the Start compiler; the browser path never calls it.
vi.mock('@/server/session', () => ({ getServerSession: vi.fn() }))

const PLANS = '/api/plans'
const TRIAL = '/api/workspaces/w1/billing/trial'
const INVOICES = '/api/workspaces/w1/billing/invoices'

const NO_PLAN = billingSummary({
  plan: null,
  interval: null,
  status: 'NONE',
  termEndsAt: null,
  comments: { used: 0, limit: 0, resetsAt: null },
  workspaces: { used: 1, limit: 0 },
  pages: { used: 0, limit: 0 },
  trialEligible: true,
})

interface ApiOptions {
  plans?: () => Response
  summary?: BillingSummary
  trial?: (body: unknown) => Response
  session?: unknown
}

/** `_app` shell + `/billing` as the owner (+ `/onboarding` after a trial); every other request fails the test. */
function plansApi({ plans = () => json(200, plansResponse()), summary = NO_PLAN, trial, session = SESSION }: ApiOptions = {}) {
  let current = summary
  mockApi({
    '/api/auth/get-session': () => json(200, session),
    ...pagesApi([]),
    ...teamApi(),
    [INVOICES]: () => json(200, { items: [], total: 0, skip: 0, take: 10 }),
    [PLANS]: plans,
    [SUMMARY]: (init) => {
      if ((init?.method ?? 'GET') !== 'GET') throw new Error('Unexpected summary method')
      return json(200, current)
    },
    [TRIAL]: (init) => {
      if (init?.method !== 'POST' || !trial) throw new Error('Unexpected trial call')
      const body: unknown = JSON.parse(String(init.body))
      const response = trial(body)
      if (response.ok) current = billingSummary({ status: 'TRIALING', plan: { slug: 'starter', name: 'Starter' }, trialEligible: false })
      return response
    },
  })
}

const copy = {
  en: {
    title: 'Choose the plan for your business',
    monthly: 'Monthly',
    yearly: 'Yearly',
    saveUpTo: 'Save up to 10%',
    switchLabel: 'Bill yearly',
    perMonth: '/month',
    choose: (name: string) => `Choose ${name}`,
    trial: 'Start free 7-day trial',
    trialNote: '300 comments included. No payment needed.',
    starterPrice: '৳499',
    starterList: '৳999',
    starterYearly: '৳449',
    starterYearlyList: '৳949',
    billedYearly: 'Billed ৳5,388 yearly',
    monthlyOnly: 'Monthly billing only',
    starterSaving: '৳500 off',
    growthSaving: '50% off',
    badge: 'Popular',
    description: 'For growing brands',
    pages: '1 Facebook & Instagram Page',
    comments: '2,500 comments scanned a month',
    trialUsed: 'Your account has already used its free trial.',
    trialImpersonated: 'A trial can’t be started while impersonating. The owner has to start it.',
    loadFailed: 'Couldn’t load the plans.',
    retry: 'Try again',
  },
  bn: {
    title: 'আপনার ব্যবসার জন্য প্ল্যান বেছে নিন',
    monthly: 'মাসিক',
    yearly: 'বার্ষিক',
    saveUpTo: '১০% পর্যন্ত সাশ্রয়',
    switchLabel: 'বার্ষিক বিল',
    perMonth: '/মাস',
    choose: (name: string) => `${name} বেছে নিন`,
    trial: '৭ দিনের ফ্রি ট্রায়াল শুরু করুন',
    trialNote: '৩০০টি কমেন্ট সহ। কোনো পেমেন্ট লাগবে না।',
    starterPrice: '৳৪৯৯',
    starterList: '৳৯৯৯',
    starterYearly: '৳৪৪৯',
    starterYearlyList: '৳৯৪৯',
    billedYearly: 'বছরে ৳৫,৩৮৮ বিল',
    monthlyOnly: 'শুধু মাসিক বিল',
    starterSaving: '৳৫০০ ছাড়',
    growthSaving: '৫০% ছাড়',
    badge: 'জনপ্রিয়',
    description: 'বাড়তে থাকা ব্র্যান্ডের জন্য',
    pages: '১টি ফেসবুক ও ইনস্টাগ্রাম পেজ',
    comments: 'মাসে ২,৫০০টি কমেন্ট যাচাই',
    trialUsed: 'আপনার অ্যাকাউন্টে ফ্রি ট্রায়াল আগেই ব্যবহার করা হয়েছে।',
    trialImpersonated: 'ইমপারসোনেশনের সময় ট্রায়াল শুরু করা যায় না। মালিককে নিজে শুরু করতে হবে।',
    loadFailed: 'প্ল্যানগুলো লোড করা যায়নি।',
    retry: 'আবার চেষ্টা করুন',
  },
} as const

const card = (name: string) => screen.getByRole('listitem', { name })

beforeEach(() => {
  fetchMock.mockReset()
  vi.stubGlobal('fetch', fetchMock)
  stubAppGlobals()
  // jsdom has no scrollIntoView; the router calls it for the `#plans` hash.
  Element.prototype.scrollIntoView = vi.fn()
})
afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

// `/plans` is now the last section of `/billing`; card prices, the interval rail and checkout are covered in `-billing.test.tsx`.
describe.each(['en', 'bn'] as const)('plans section on /billing (%s)', (language) => {
  const t = copy[language]

  it('/plans redirects to /billing#plans, which shows the heading and every plan', async () => {
    plansApi()
    const { history } = renderAppRoute('/plans', language)
    expect(await screen.findByRole('heading', { level: 2, name: t.title })).toBeTruthy()
    expect(history.location.pathname).toBe('/billing')
    expect(history.location.hash).toBe('#plans')
    expect(await screen.findAllByTestId('plan-card')).toHaveLength(3)
  })

  it('shows the trial button only while the account is trial-eligible', async () => {
    plansApi()
    renderAppRoute('/billing', language)
    await screen.findAllByTestId('plan-card')

    const starter = card('Starter')
    const button = await within(starter).findByRole('button', { name: t.trial })
    expect(button.dataset.variant).toBe('outline') // Starter isn't the highlighted plan
    expect(within(starter).getByText(t.trialNote)).toBeTruthy()
    expect(within(starter).queryByRole('button', { name: t.choose('Starter') })).toBeNull()
    expect(within(card('Growth')).getByRole('button', { name: t.choose('Growth') })).toBeTruthy()
    cleanup()

    plansApi({ summary: { ...NO_PLAN, trialEligible: false } })
    renderAppRoute('/billing', language)
    await screen.findAllByTestId('plan-card')
    expect(await within(card('Starter')).findByRole('button', { name: t.choose('Starter') })).toBeTruthy()
    expect(screen.queryByRole('button', { name: t.trial })).toBeNull()
  })

  it('starts the trial: POST { planId }, summary updated, then /onboarding', async () => {
    plansApi({ trial: () => json(201, billingSummary({ status: 'TRIALING', trialEligible: false })) })
    const { history, queryClient } = renderAppRoute('/billing', language)

    fireEvent.click(await within(await screen.findByRole('listitem', { name: 'Starter' })).findByRole('button', { name: t.trial }))

    await waitFor(() => expect(history.location.pathname).toBe('/onboarding'))
    expect(callsTo(TRIAL)).toEqual([{ path: TRIAL, method: 'POST', body: { planId: 'plan-starter' } }])
    expect(queryClient.getQueryData(['workspace', 'w1', 'billing', 'summary'])).toMatchObject({ status: 'TRIALING' })
    await waitFor(() => expect(callsTo(PAGES).length).toBeGreaterThan(0))
  })

  it('explains a failed trial (409 TRIAL_ALREADY_USED) and refreshes the cards', async () => {
    plansApi({ trial: () => json(409, { statusCode: 409, message: 'used', code: 'TRIAL_ALREADY_USED' }) })
    const { history } = renderAppRoute('/billing', language)

    fireEvent.click(await within(await screen.findByRole('listitem', { name: 'Starter' })).findByRole('button', { name: t.trial }))

    expect((await screen.findByRole('alert')).textContent).toContain(t.trialUsed)
    expect(history.location.pathname).toBe('/billing')
    await waitFor(() => expect(callsTo(PLANS).length).toBe(2))
  })

  it('offers a retry when the plans fail to load', async () => {
    let fail = true
    plansApi({ plans: () => (fail ? json(503, { statusCode: 503, message: 'down' }) : json(200, plansResponse())) })
    renderAppRoute('/billing', language)

    expect((await screen.findByRole('alert')).textContent).toContain(t.loadFailed)
    fail = false
    fireEvent.click(screen.getByRole('button', { name: t.retry }))
    expect(await screen.findAllByTestId('plan-card')).toHaveLength(3)
  })
})
