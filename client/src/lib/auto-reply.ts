import { queryOptions } from '@tanstack/react-query'
import { apiFetch, type ApiError } from '@/lib/api'
import type { ContentFn } from '@/lib/auth-errors'
import { bnNumber, type Language } from '@/lib/language'
import { genericFailure } from '@/lib/meta-messages'
import type { ModerationCategory } from '@/lib/moderation-policy'

/**
 * Auto-reply module (AR-T1). Mirrors `backend/src/auto-reply/dto/auto-reply.dto.ts`:
 * - `GET …/auto-reply` → `AutoReplyOverview`; `PATCH …/auto-reply` `{ enabled }` (the only rule)
 * - `POST …/auto-reply/templates`, `PATCH|DELETE …/auto-reply/templates/:id` (owner/admin)
 * A template = AI result (category) + the user's meaning (phrases customers write, no AI) + an English
 * and/or a Bangla reply (the comment's language is used, else the other one) + its own on/off switch.
 */

export const AUTO_REPLY_TEXT_MAX_CHARS = 500
export const AUTO_REPLY_MAX_PHRASES = 20
export const AUTO_REPLY_PHRASE_MAX_CHARS = 100

export interface AutoReplyTemplate {
  id: string
  category: ModerationCategory
  /** The meaning: phrases customers write; empty = every comment with this result. */
  phrases: string[]
  replyEn: string | null
  replyBn: string | null
  enabled: boolean
  createdAt: string
  updatedAt: string
}

export interface AutoReplyOverview {
  enabled: boolean
  /** The live plan's template limit (0 = no plan / not included). */
  limit: number
  templates: AutoReplyTemplate[]
}

export type TemplateInput = Partial<Pick<AutoReplyTemplate, 'category' | 'phrases' | 'replyEn' | 'replyBn' | 'enabled'>>

const base = (workspaceId: string) => `/api/workspaces/${encodeURIComponent(workspaceId)}/auto-reply`

export const autoReplyQueryKey = (workspaceId: string) => ['workspace', workspaceId, 'auto-reply'] as const

export function autoReplyQueryOptions(workspaceId: string) {
  return queryOptions({
    queryKey: autoReplyQueryKey(workspaceId),
    queryFn: () => apiFetch<AutoReplyOverview>(base(workspaceId)),
  })
}

export function setAutoReplyEnabled(workspaceId: string, enabled: boolean): Promise<AutoReplyOverview> {
  return apiFetch<AutoReplyOverview>(base(workspaceId), { method: 'PATCH', body: { enabled } })
}

/** Creates (`id` null) or updates a template. */
export function saveTemplate(workspaceId: string, id: string | null, input: TemplateInput): Promise<AutoReplyTemplate> {
  return id
    ? apiFetch<AutoReplyTemplate>(`${base(workspaceId)}/templates/${encodeURIComponent(id)}`, { method: 'PATCH', body: input })
    : apiFetch<AutoReplyTemplate>(`${base(workspaceId)}/templates`, { method: 'POST', body: input })
}

export function deleteTemplate(workspaceId: string, id: string): Promise<void> {
  return apiFetch<void>(`${base(workspaceId)}/templates/${encodeURIComponent(id)}`, { method: 'DELETE' })
}

/** The same normalisation the backend stores phrases in (NFKC, lower-case, one space). */
export function normalizePhrase(text: string): string {
  return text.normalize('NFKC').toLowerCase().replace(/\s+/gu, ' ').trim()
}

const count = (value: unknown, language: Language) =>
  typeof value === 'number' ? (language === 'bn' ? bnNumber(value) : String(value)) : '?'

export function autoReplyErrorMessage(error: ApiError, content: ContentFn, language: Language): string {
  if (error.status === 409 && error.code === 'AUTO_REPLY_TEMPLATE_LIMIT_REACHED') {
    const limit = error.details?.limit
    return limit === 0
      ? content('Your plan doesn’t include auto-reply templates.', 'আপনার প্ল্যানে অটো-রিপ্লাই টেমপ্লেট নেই।')
      : content(
          `Your plan allows ${count(limit, language)} templates. Delete one or upgrade to add more.`,
          `আপনার প্ল্যানে ${count(limit, language)}টি টেমপ্লেট রাখা যায়। আরও যোগ করতে একটি মুছুন বা প্ল্যান আপগ্রেড করুন।`,
        )
  }
  if (error.status === 400 && error.code === 'AUTO_REPLY_TEXT_REQUIRED') {
    return content('Write the reply in English, Bangla or both.', 'উত্তরটি ইংরেজি, বাংলা বা দুই ভাষাতেই লিখুন।')
  }
  if (error.status === 400) return content('Some fields aren’t valid. Check them and try again.', 'কিছু ঘর সঠিক নয়। দেখে আবার চেষ্টা করুন।')
  if (error.status === 403) {
    return content(
      'Only workspace owners and admins can manage auto-replies.',
      'শুধু ওয়ার্কস্পেসের মালিক ও অ্যাডমিন অটো-রিপ্লাই পরিচালনা করতে পারেন।',
    )
  }
  if (error.status === 404) return content('This template or workspace couldn’t be found.', 'টেমপ্লেট বা ওয়ার্কস্পেসটি খুঁজে পাওয়া যায়নি।')
  return genericFailure(error, content)
}
