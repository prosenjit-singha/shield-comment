import { Transform } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsBoolean,
  IsOptional,
  IsIn,
  IsString,
  MaxLength,
  MinLength,
  ValidateIf,
} from 'class-validator';
import {
  MODERATION_CATEGORIES,
  type ModerationCategory,
} from '../../moderation/moderation.constants.js';
import {
  AUTO_REPLY_MAX_PHRASES,
  AUTO_REPLY_PHRASE_MAX_CHARS,
  AUTO_REPLY_TEXT_MAX_CHARS,
} from '../auto-reply.constants.js';

/**
 * Auto-reply API (AR-T1), owner/admin of the workspace:
 * - `GET …/auto-reply` → `AutoReplyOverview`
 * - `PATCH …/auto-reply` `{ enabled }` → `AutoReplyOverview` (the module's only rule)
 * - `POST …/auto-reply/templates` → template; 409 `AUTO_REPLY_TEMPLATE_LIMIT_REACHED` `details { limit, count }`;
 *   400 `AUTO_REPLY_TEXT_REQUIRED` when neither `replyEn` nor `replyBn` is set (also after a PATCH)
 * - `PATCH …/auto-reply/templates/:templateId` (partial) → template; `DELETE` → 204. Unknown id → 404.
 */

const unlessAbsent = <T extends object>(key: keyof T) =>
  ValidateIf((o: T) => o[key] !== undefined);

const trimEach = ({ value }: { value: unknown }) =>
  Array.isArray(value)
    ? value.map((v) => (typeof v === 'string' ? v.trim() : v))
    : value;

export class UpdateAutoReplySettingsDto {
  @IsBoolean()
  enabled!: boolean;
}

/** Reply texts: trimmed, 1–500 chars; `null` (or a blank text) = none in that language. */
const replyText = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim() || null : value;

export class UpdateAutoReplyTemplateDto {
  @unlessAbsent<UpdateAutoReplyTemplateDto>('category')
  @IsIn(MODERATION_CATEGORIES)
  category?: ModerationCategory;

  /** The meaning: phrases customers write; empty = every comment with this result. */
  @unlessAbsent<UpdateAutoReplyTemplateDto>('phrases')
  @Transform(trimEach)
  @IsArray()
  @ArrayMaxSize(AUTO_REPLY_MAX_PHRASES)
  @IsString({ each: true })
  @MinLength(1, { each: true })
  @MaxLength(AUTO_REPLY_PHRASE_MAX_CHARS, { each: true })
  phrases?: string[];

  @Transform(replyText)
  @IsOptional()
  @IsString()
  @MaxLength(AUTO_REPLY_TEXT_MAX_CHARS)
  replyEn?: string | null;

  @Transform(replyText)
  @IsOptional()
  @IsString()
  @MaxLength(AUTO_REPLY_TEXT_MAX_CHARS)
  replyBn?: string | null;

  @unlessAbsent<UpdateAutoReplyTemplateDto>('enabled')
  @IsBoolean()
  enabled?: boolean;
}

export class CreateAutoReplyTemplateDto {
  @IsIn(MODERATION_CATEGORIES)
  category!: ModerationCategory;

  @Transform(trimEach)
  @IsArray()
  @ArrayMaxSize(AUTO_REPLY_MAX_PHRASES)
  @IsString({ each: true })
  @MinLength(1, { each: true })
  @MaxLength(AUTO_REPLY_PHRASE_MAX_CHARS, { each: true })
  phrases!: string[];

  @Transform(replyText)
  @IsOptional()
  @IsString()
  @MaxLength(AUTO_REPLY_TEXT_MAX_CHARS)
  replyEn?: string | null;

  @Transform(replyText)
  @IsOptional()
  @IsString()
  @MaxLength(AUTO_REPLY_TEXT_MAX_CHARS)
  replyBn?: string | null;

  @IsOptional()
  @IsBoolean()
  enabled?: boolean;
}

export interface AutoReplyTemplateResponse {
  id: string;
  category: ModerationCategory;
  phrases: string[];
  replyEn: string | null;
  replyBn: string | null;
  enabled: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface AutoReplyOverview {
  enabled: boolean;
  /** The live plan's `limits.autoReplyTemplates` (0 = no plan / not included). */
  limit: number;
  templates: AutoReplyTemplateResponse[];
}
