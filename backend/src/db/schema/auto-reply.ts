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
 * Auto-reply module (AR-T1, AR-T2). A template = AI result (`category`) + a user-defined meaning
 * (phrases; no AI) + an English and/or a Bangla reply, and its own on/off switch. One settings row per workspace holds the module's only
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
    /**
     * The meaning: phrases customers write (`normalizeRuleText` form), matched as substrings, no AI.
     * Empty = every comment of the category.
     */
    phrases: text().array().notNull().default([]),
    /** Reply for English comments; `null` = use the Bangla one (at least one is set). */
    replyEn: text(),
    /** Reply for Bangla and Banglish comments; `null` = use the English one. */
    replyBn: text(),
    /** The client may switch a single template off without deleting it. */
    enabled: boolean().notNull().default(true),
    ...timestamps,
  },
  (t) => [
    index().on(t.workspaceId, t.createdAt),
    check(
      'auto_reply_templates_category_check',
      sql.raw(inListSql('category', MODERATION_CATEGORIES)),
    ),
    check(
      'auto_reply_templates_replies_check',
      sql.raw(
        `(reply_en is not null or reply_bn is not null) and (${lengthSql('reply_en', 1, AUTO_REPLY_TEXT_MAX_CHARS, true)}) and (${lengthSql('reply_bn', 1, AUTO_REPLY_TEXT_MAX_CHARS, true)})`,
      ),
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
