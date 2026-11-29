import type { ModerationCategory } from '../moderation/moderation.constants.js';
import { normalizeRuleText } from '../moderation/rule-text.js';

/** The template fields matching needs. */
export interface MatchableTemplate {
  category: ModerationCategory;
  phrases: string[];
  replyText: string;
}

/** Phrases as stored: normalised like comment text (`normalizeRuleText`), empties and repeats dropped. */
export function normalizePhrases(phrases: readonly string[]): string[] {
  return [...new Set(phrases.map(normalizeRuleText).filter((p) => p !== ''))];
}

/**
 * Pure match (AR-T1): the AI gives only the result (`category`); the meaning is the user's phrases,
 * matched as plain substrings of the normalised comment. Among the category's templates (in the
 * given order) the first whose phrase occurs wins; else the first with no phrases (a catch-all);
 * else `null`.
 */
export function matchTemplate<T extends MatchableTemplate>(
  templates: readonly T[],
  category: ModerationCategory,
  message: string,
): T | null {
  const text = normalizeRuleText(message);
  const own = templates.filter((t) => t.category === category);
  return (
    own.find((t) => t.phrases.some((p) => text.includes(p))) ??
    own.find((t) => t.phrases.length === 0) ??
    null
  );
}
