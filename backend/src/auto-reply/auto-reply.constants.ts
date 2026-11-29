/** Auto-reply limits (AR-T1). Templates per workspace come from the plan (`limits.autoReplyTemplates`). */
export { AUTO_REPLY_TEXT_MAX_CHARS } from '../moderation/moderation.constants.js';
export const AUTO_REPLY_MEANING_MAX_CHARS = 80;
export const AUTO_REPLY_MAX_PHRASES = 20;
export const AUTO_REPLY_PHRASE_MAX_CHARS = 100;

export const AUTO_REPLY_ERROR_CODES = {
  /** 409: the plan's `limits.autoReplyTemplates` is used up; `details { limit, count }`. */
  limitReached: 'AUTO_REPLY_TEMPLATE_LIMIT_REACHED',
} as const;
