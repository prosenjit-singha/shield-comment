import { describe, expect, it } from 'vitest'
import { ApiError } from '@/lib/api'
import { autoReplyErrorMessage, normalizePhrase } from '@/lib/auto-reply'

const en = (english: string) => english

describe('auto-reply helpers (AR-T1)', () => {
  it('normalises phrases like the backend', () => {
    expect(normalizePhrase('  Address   KOTHAI ')).toBe('address kothai')
  })

  it('explains the plan limit', () => {
    const limit = (n: number) =>
      autoReplyErrorMessage(new ApiError(409, 'x', { code: 'AUTO_REPLY_TEMPLATE_LIMIT_REACHED', details: { limit: n, count: n } }), en, 'en')
    expect(limit(5)).toBe('Your plan allows 5 templates. Delete one or upgrade to add more.')
    expect(limit(0)).toBe('Your plan doesn’t include auto-reply templates.')
  })

  it('asks for at least one reply language', () => {
    expect(autoReplyErrorMessage(new ApiError(400, 'x', { code: 'AUTO_REPLY_TEXT_REQUIRED' }), en, 'en')).toBe(
      'Write the reply in English, Bangla or both.',
    )
  })
})
