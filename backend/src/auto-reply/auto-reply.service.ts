import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import { and, asc, count, eq } from 'drizzle-orm';
import type { Database } from '../db/database.js';
import { autoReplySettings, autoReplyTemplates } from '../db/schema/index.js';
import type {
  CommentLanguage,
  ModerationCategory,
} from '../moderation/moderation.constants.js';
import {
  findLiveSubscription,
  type LiveSubscriptionExecutor,
} from '../wallet/live-subscription.queries.js';
import { AUTO_REPLY_ERROR_CODES } from './auto-reply.constants.js';
import {
  matchTemplate,
  normalizePhrases,
  replyIn,
} from './auto-reply.rules.js';
import type {
  AutoReplyOverview,
  AutoReplyTemplateResponse,
  CreateAutoReplyTemplateDto,
  UpdateAutoReplyTemplateDto,
} from './dto/auto-reply.dto.js';

/** The live plan's template limit (no live plan = 0). */
export async function autoReplyTemplateLimit(
  executor: LiveSubscriptionExecutor,
  workspaceId: string,
): Promise<number> {
  const live = await findLiveSubscription(executor, workspaceId, new Date());
  return live?.plan.featureConfig.limits.autoReplyTemplates ?? 0;
}

/** 400 unless the template keeps an English or a Bangla reply. */
function assertReply(replies: {
  replyEn?: string | null;
  replyBn?: string | null;
}): void {
  if (!replies.replyEn && !replies.replyBn) {
    throw new BadRequestException({
      message: 'Write the reply in English, Bangla or both.',
      error: 'Bad Request',
      code: AUTO_REPLY_ERROR_CODES.replyRequired,
    });
  }
}

const toResponse = (
  row: typeof autoReplyTemplates.$inferSelect,
): AutoReplyTemplateResponse => ({
  id: row.id,
  category: row.category,
  phrases: row.phrases,
  replyEn: row.replyEn,
  replyBn: row.replyBn,
  enabled: row.enabled,
  createdAt: row.createdAt,
  updatedAt: row.updatedAt,
});

/**
 * Auto-reply module (AR-T1): templates (AI result + user meaning + reply text), the on/off rule
 * and the reply lookup the moderation worker and the playground call. Every query is scoped by
 * `workspace_id`; the controller has already checked owner/admin access.
 */
@Injectable()
export class AutoReplyService {
  constructor(@InjectDrizzle() private readonly db: Database) {}

  async overview(workspaceId: string): Promise<AutoReplyOverview> {
    const [settings, templates, limit] = await Promise.all([
      this.db
        .select({ enabled: autoReplySettings.enabled })
        .from(autoReplySettings)
        .where(eq(autoReplySettings.workspaceId, workspaceId)),
      this.templates(workspaceId),
      autoReplyTemplateLimit(this.db, workspaceId),
    ]);
    return {
      enabled: settings[0]?.enabled ?? false,
      limit,
      templates: templates.map(toResponse),
    };
  }

  async setEnabled(
    workspaceId: string,
    enabled: boolean,
  ): Promise<AutoReplyOverview> {
    await this.db
      .insert(autoReplySettings)
      .values({ workspaceId, enabled })
      .onConflictDoUpdate({
        target: autoReplySettings.workspaceId,
        set: { enabled, updatedAt: new Date() },
      });
    return this.overview(workspaceId);
  }

  /**
   * One transaction: the settings row is locked (`FOR UPDATE`) so two creates of a workspace run
   * one at a time and can't both pass the limit; count ≥ plan limit → 409.
   */
  async create(
    workspaceId: string,
    dto: CreateAutoReplyTemplateDto,
  ): Promise<AutoReplyTemplateResponse> {
    assertReply(dto);
    return this.db.transaction(async (tx) => {
      await tx
        .insert(autoReplySettings)
        .values({ workspaceId })
        .onConflictDoNothing();
      await tx
        .select({ id: autoReplySettings.workspaceId })
        .from(autoReplySettings)
        .where(eq(autoReplySettings.workspaceId, workspaceId))
        .for('update');
      const [{ value: used }] = await tx
        .select({ value: count() })
        .from(autoReplyTemplates)
        .where(eq(autoReplyTemplates.workspaceId, workspaceId));
      const limit = await autoReplyTemplateLimit(tx, workspaceId);
      if (used >= limit) {
        throw new ConflictException({
          message: 'Your plan’s auto-reply template limit is reached.',
          error: 'Conflict',
          code: AUTO_REPLY_ERROR_CODES.limitReached,
          details: { limit, count: used },
        });
      }
      const [row] = await tx
        .insert(autoReplyTemplates)
        .values({
          workspaceId,
          category: dto.category,
          phrases: normalizePhrases(dto.phrases),
          replyEn: dto.replyEn ?? null,
          replyBn: dto.replyBn ?? null,
          enabled: dto.enabled ?? true,
        })
        .returning();
      return toResponse(row);
    });
  }

  async update(
    workspaceId: string,
    templateId: string,
    dto: UpdateAutoReplyTemplateDto,
  ): Promise<AutoReplyTemplateResponse> {
    return this.db.transaction(async (tx) => {
      const [current] = await tx
        .select()
        .from(autoReplyTemplates)
        .where(this.own(workspaceId, templateId))
        .for('update');
      if (!current)
        throw new NotFoundException('Auto-reply template not found');
      const replyEn = dto.replyEn !== undefined ? dto.replyEn : current.replyEn;
      const replyBn = dto.replyBn !== undefined ? dto.replyBn : current.replyBn;
      assertReply({ replyEn, replyBn });
      const [row] = await tx
        .update(autoReplyTemplates)
        .set({
          category: dto.category,
          phrases: dto.phrases && normalizePhrases(dto.phrases),
          replyEn,
          replyBn,
          enabled: dto.enabled,
          updatedAt: new Date(),
        })
        .where(this.own(workspaceId, templateId))
        .returning();
      return toResponse(row);
    });
  }

  async remove(workspaceId: string, templateId: string): Promise<void> {
    const rows = await this.db
      .delete(autoReplyTemplates)
      .where(this.own(workspaceId, templateId))
      .returning({ id: autoReplyTemplates.id });
    if (rows.length === 0)
      throw new NotFoundException('Auto-reply template not found');
  }

  /**
   * The reply for a classified comment, or `null`: the switch is on, the live plan includes
   * templates (limit > 0) and a switched-on template matches the AI result + the user's meaning
   * phrases. The text is in the comment's language when the template has it, else the other one.
   */
  async replyFor(
    workspaceId: string,
    category: ModerationCategory,
    message: string,
    language: CommentLanguage,
  ): Promise<string | null> {
    const [settings] = await this.db
      .select({ enabled: autoReplySettings.enabled })
      .from(autoReplySettings)
      .where(eq(autoReplySettings.workspaceId, workspaceId));
    if (!settings?.enabled) return null;
    if ((await autoReplyTemplateLimit(this.db, workspaceId)) === 0) return null;
    const templates = await this.templates(workspaceId);
    const template = matchTemplate(templates, category, message);
    return template ? replyIn(template, language) : null;
  }

  private templates(workspaceId: string) {
    return this.db
      .select()
      .from(autoReplyTemplates)
      .where(eq(autoReplyTemplates.workspaceId, workspaceId))
      .orderBy(asc(autoReplyTemplates.createdAt), asc(autoReplyTemplates.id));
  }

  private own(workspaceId: string, templateId: string) {
    return and(
      eq(autoReplyTemplates.workspaceId, workspaceId),
      eq(autoReplyTemplates.id, templateId),
    );
  }
}
