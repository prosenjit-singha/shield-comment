import { sql } from 'drizzle-orm';
import {
  boolean,
  check,
  index,
  pgTable,
  text,
  uuid,
} from 'drizzle-orm/pg-core';
import {
  AUTO_REPLY_MAX_PHRASES,
  AUTO_REPLY_MEANING_MAX_CHARS,
  AUTO_REPLY_TEXT_MAX_CHARS,
} from '../../auto-reply/auto-reply.constants.js';
import {
  MODERATION_CATEGORIES,
  type ModerationCategory,
} from '../../moderation/moderation.constants.js';
import { inListSql, lengthSql } from './check-sql.js';
import { id, timestamps } from './columns.js';
import { workspaces } from './workspaces.js';

/**
 * Auto-reply module (AR-T1). A template = AI result (`category`) + a user-defined meaning (a label
 * and its phrases; no AI) + the reply text. One settings row per workspace holds the module's only
 * rule: the on/off switch. Workspace FKs `restrict`, like `moderation_policies`.
 */
export const autoReplyTemplates = pgTable(
  'auto_reply_templates',
  {
    id: id(),
    workspaceId: uuid()
      .notNull()
      .references(() => workspaces.id, { onDelete: 'restrict' }),
    category: text().$type<ModerationCategory>().notNull(),
    /** Label of the meaning, e.g. "Asking for address". */
    meaning: text().notNull(),
    /** Normalised phrases (`normalizeRuleText`); empty = every comment of the category. */
    phrases: text().array().notNull().default([]),
    replyText: text().notNull(),
    ...timestamps,
  },
  (t) => [
    index().on(t.workspaceId, t.createdAt),
    check(
      'auto_reply_templates_category_check',
      sql.raw(inListSql('category', MODERATION_CATEGORIES)),
    ),
    check(
      'auto_reply_templates_meaning_check',
      sql.raw(lengthSql('meaning', 1, AUTO_REPLY_MEANING_MAX_CHARS)),
    ),
    check(
      'auto_reply_templates_reply_text_check',
      sql.raw(lengthSql('reply_text', 1, AUTO_REPLY_TEXT_MAX_CHARS)),
    ),
    check(
      'auto_reply_templates_phrases_check',
      sql.raw(
        `cardinality(phrases) <= ${AUTO_REPLY_MAX_PHRASES} and array_position(phrases, null) is null`,
      ),
    ),
  ],
);

export const autoReplySettings = pgTable('auto_reply_settings', {
  workspaceId: uuid()
    .primaryKey()
    .references(() => workspaces.id, { onDelete: 'restrict' }),
  /** The module's one rule: send matching replies or not. */
  enabled: boolean().notNull().default(false),
  ...timestamps,
});
