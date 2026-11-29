import { Transform } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsBoolean,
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
  AUTO_REPLY_MEANING_MAX_CHARS,
  AUTO_REPLY_PHRASE_MAX_CHARS,
  AUTO_REPLY_TEXT_MAX_CHARS,
} from '../auto-reply.constants.js';

/**
 * Auto-reply API (AR-T1), owner/admin of the workspace:
 * - `GET …/auto-reply` → `AutoReplyOverview`
 * - `PATCH …/auto-reply` `{ enabled }` → `AutoReplyOverview` (the module's only rule)
 * - `POST …/auto-reply/templates` → template; 409 `AUTO_REPLY_TEMPLATE_LIMIT_REACHED` `details { limit, count }`
 * - `PATCH …/auto-reply/templates/:templateId` (partial) → template; `DELETE` → 204. Unknown id → 404.
 */

const unlessAbsent = <T extends object>(key: keyof T) =>
  ValidateIf((o: T) => o[key] !== undefined);

const trim = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim() : value;

const trimEach = ({ value }: { value: unknown }) =>
  Array.isArray(value)
    ? value.map((v) => (typeof v === 'string' ? v.trim() : v))
    : value;

export class UpdateAutoReplySettingsDto {
  @IsBoolean()
  enabled!: boolean;
}

export class UpdateAutoReplyTemplateDto {
  @unlessAbsent<UpdateAutoReplyTemplateDto>('category')
  @IsIn(MODERATION_CATEGORIES)
  category?: ModerationCategory;

  @unlessAbsent<UpdateAutoReplyTemplateDto>('meaning')
  @Transform(trim)
  @IsString()
  @MinLength(1)
  @MaxLength(AUTO_REPLY_MEANING_MAX_CHARS)
  meaning?: string;

  /** Phrases that mark the meaning; empty = every comment with this result. */
  @unlessAbsent<UpdateAutoReplyTemplateDto>('phrases')
  @Transform(trimEach)
  @IsArray()
  @ArrayMaxSize(AUTO_REPLY_MAX_PHRASES)
  @IsString({ each: true })
  @MinLength(1, { each: true })
  @MaxLength(AUTO_REPLY_PHRASE_MAX_CHARS, { each: true })
  phrases?: string[];

  @unlessAbsent<UpdateAutoReplyTemplateDto>('replyText')
  @Transform(trim)
  @IsString()
  @MinLength(1)
  @MaxLength(AUTO_REPLY_TEXT_MAX_CHARS)
  replyText?: string;
}

export class CreateAutoReplyTemplateDto {
  @IsIn(MODERATION_CATEGORIES)
  category!: ModerationCategory;

  @Transform(trim)
  @IsString()
  @MinLength(1)
  @MaxLength(AUTO_REPLY_MEANING_MAX_CHARS)
  meaning!: string;

  @Transform(trimEach)
  @IsArray()
  @ArrayMaxSize(AUTO_REPLY_MAX_PHRASES)
  @IsString({ each: true })
  @MinLength(1, { each: true })
  @MaxLength(AUTO_REPLY_PHRASE_MAX_CHARS, { each: true })
  phrases!: string[];

  @Transform(trim)
  @IsString()
  @MinLength(1)
  @MaxLength(AUTO_REPLY_TEXT_MAX_CHARS)
  replyText!: string;
}

export interface AutoReplyTemplateResponse {
  id: string;
  category: ModerationCategory;
  meaning: string;
  phrases: string[];
  replyText: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface AutoReplyOverview {
  enabled: boolean;
  /** The live plan's `limits.autoReplyTemplates` (0 = no plan / not included). */
  limit: number;
  templates: AutoReplyTemplateResponse[];
}
