import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { AutoReplyOverview } from '@/lib/auto-reply'
import { dashboardApi, renderAppRoute, SESSION, stubAppGlobals, summaryApi } from '@/test/app-routes'
import { callsTo, fetchMock, json, mockApi } from '@/test/auth-routes'

vi.mock('@/server/session', () => ({ getServerSession: vi.fn() }))

// AR-T3 `/auto-reply`: empty states (no plan / no templates + starter examples) and the heading button.
const BASE = '/api/workspaces/w1/auto-reply'
const TEMPLATE = {
  id: 't1',
  category: 'SAFE_INQUIRY' as const,
  phrases: ['address kothai'],
  replyEn: 'Amborkhana, Sylhet',
  replyBn: null,
  enabled: true,
  createdAt: '2026-11-29T00:00:00.000Z',
  updatedAt: '2026-11-29T00:00:00.000Z',
}

function setup(overview: AutoReplyOverview) {
  mockApi({
    '/api/auth/get-session': () => json(200, SESSION),
    ...summaryApi(),
    ...dashboardApi(),
    [BASE]: () => json(200, overview),
    [`${BASE}/templates`]: () => json(201, TEMPLATE),
  })
  renderAppRoute('/auto-reply', 'en')
}

beforeEach(() => {
  fetchMock.mockReset()
  vi.stubGlobal('fetch', fetchMock)
  stubAppGlobals()
})
afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

describe('/auto-reply', () => {
  it('no plan: an empty state that points to the plans, no New template button', async () => {
    setup({ enabled: false, limit: 0, templates: [] })
    const empty = within(await screen.findByTestId('auto-reply-plan-note'))
    expect(empty.getByRole('link', { name: 'See plans' }).getAttribute('href')).toBe('/billing')
    expect(screen.queryByRole('button', { name: 'New template' })).toBeNull()
  })

  it('no templates: a starter example opens the form prefilled and saves it', async () => {
    setup({ enabled: true, limit: 5, templates: [] })
    const empty = within(await screen.findByTestId('auto-reply-empty'))
    expect(screen.queryByRole('button', { name: 'New template' })).toBeNull()
    fireEvent.click(empty.getByRole('button', { name: /Scam warning/ }))

    const form = within(screen.getByTestId('auto-reply-form'))
    expect((form.getByRole('textbox', { name: 'Bangla' }) as HTMLTextAreaElement).value).toContain('বিকাশ')
    fireEvent.click(form.getByRole('button', { name: 'Save template' }))
    await waitFor(() => expect(callsTo(`${BASE}/templates`)).toHaveLength(1))
    expect(callsTo(`${BASE}/templates`)[0]!.body).toMatchObject({ category: 'SCAM_PHISHING', phrases: [] })
  })

  it('with templates: New template sits in the Templates heading', async () => {
    setup({ enabled: true, limit: 5, templates: [TEMPLATE] })
    await screen.findByTestId('auto-reply-template')
    const section = within(screen.getByTestId('auto-reply-templates'))
    fireEvent.click(section.getByRole('button', { name: 'New template' }))
    expect(screen.getByTestId('auto-reply-form')).toBeTruthy()
    expect((section.getByRole('button', { name: 'New template' }) as HTMLButtonElement).disabled).toBe(true)
  })
})
