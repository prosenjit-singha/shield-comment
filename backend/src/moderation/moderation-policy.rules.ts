import { BadRequestException, ConflictException } from '@nestjs/common';
import type { PlanFeatureConfig, PlanFeatureKey } from '../db/schema/plans.js';
import {
  MODERATION_POLICY_ERROR_CODES,
  type ModerationPolicyResponse,
  type RulesPatchDto,
  type UpdateModerationPolicyDto,
} from './dto/moderation-policy.dto.js';
import {
  CONTEXT_LEVELS,
  type ContextLevel,
  MAX_ALLOWED_DOMAINS,
  MAX_BLOCKED_KEYWORDS,
  MAX_KEYWORD_CHARS,
  MODERATION_CATEGORIES,
  MODERATION_CATEGORY_KEYS,
  type ModerationCategory,
  RULE_KINDS,
} from './moderation.constants.js';
import {
  type CategoryRule,
  type ModerationPolicy,
  type ModerationPolicyRow,
  toModerationPolicy,
} from './moderation.queries.js';
import { normalizeDomain, normalizeRuleText } from './rule-text.js';

/** Pure helpers of the policy API (M5-T8, rules M6-T1): patch merge, checks, diff, row values. */

/** D8 level → the plan flag that offers it (admin-editable per plan). */
export const AI_CONTEXT_LEVEL_FEATURE = {
  comment_only: 'aiContextCommentOnly',
  page_name: 'aiContextPageName',
  post_caption: 'aiContextPostCaption',
} as const satisfies Record<ContextLevel, PlanFeatureKey>;
type AiContextFeature = (typeof AI_CONTEXT_LEVEL_FEATURE)[ContextLevel];

/** Plan flags the policy API reads (M6 D4 rules, D8 AI analysis levels). */
export type PolicyPlanFeatures = Pick<
  PlanFeatureConfig['features'],
  'customBlocklist' | 'autoHideScams' | AiContextFeature
>;

/** The D8 levels the plan offers, in `CONTEXT_LEVELS` order. */
export function availableContextLevels(
  features: PolicyPlanFeatures,
): ContextLevel[] {
  return CONTEXT_LEVELS.filter((l) => features[AI_CONTEXT_LEVEL_FEATURE[l]]);
}

/**
 * The level the worker sends: the saved one while the plan offers it, else the richest offered
 * level below it (a downgrade never sends more data than chosen), else comment only (the AI always
 * needs the comment). An upgrade never raises it: the client picks the new level by hand.
 */
export function effectiveContextLevel(
  level: ContextLevel,
  features: PolicyPlanFeatures,
): ContextLevel {
  for (let i = CONTEXT_LEVELS.indexOf(level); i > 0; i--) {
    if (features[AI_CONTEXT_LEVEL_FEATURE[CONTEXT_LEVELS[i]]])
      return CONTEXT_LEVELS[i];
  }
  return 'comment_only';
}

const hasDefined = (o: object | undefined): boolean =>
  o !== undefined && Object.values(o).some((v) => v !== undefined);

/** `true` when the body names nothing to change (no field, or only empty nested objects). */
export function isEmptyPolicyPatch(patch: UpdateModerationPolicyDto): boolean {
  const { categories, rules, ...top } = patch;
  if (hasDefined(top)) return false;
  if (
    categories &&
    MODERATION_CATEGORIES.some((c) => hasDefined(categories[c]))
  )
    return false;
  if (!rules) return true;
  const { actions, ...lists } = rules;
  return !hasDefined(lists) && !hasDefined(actions);
}

const badRequest = (
  message: string,
  code: string,
  details: Record<string, unknown>,
) =>
  new BadRequestException({
    message,
    error: 'Bad Request',
    code,
    details,
  });

/**
 * D5/D6: the rules patch with its lists normalised and de-duplicated (first spelling wins), or a
 * 400 with a `code` (blank / too long keyword, too many keywords, bad domain, too many domains).
 */
export function normalizeRulesPatch(rules: RulesPatchDto): RulesPatchDto {
  return {
    blockedKeywords:
      rules.blockedKeywords && normalizeKeywords(rules.blockedKeywords),
    blockUrls: rules.blockUrls,
    blockPhoneNumbers: rules.blockPhoneNumbers,
    allowedDomains:
      rules.allowedDomains && normalizeDomains(rules.allowedDomains),
    actions: rules.actions,
  };
}

function normalizeKeywords(list: readonly string[]): string[] {
  const keywords = new Set<string>();
  for (const raw of list) {
    const keyword = normalizeRuleText(raw);
    // Code points, like Postgres `char_length` and the DB check.
    const chars = Array.from(keyword).length;
    if (chars < 1 || chars > MAX_KEYWORD_CHARS) {
      throw badRequest(
        `Each blocked keyword needs 1–${MAX_KEYWORD_CHARS} characters.`,
        MODERATION_POLICY_ERROR_CODES.blockedKeywordInvalid,
        { keyword: raw },
      );
    }
    keywords.add(keyword);
  }
  if (keywords.size > MAX_BLOCKED_KEYWORDS) {
    throw badRequest(
      `At most ${MAX_BLOCKED_KEYWORDS} blocked keywords.`,
      MODERATION_POLICY_ERROR_CODES.blockedKeywordsLimit,
      { max: MAX_BLOCKED_KEYWORDS },
    );
  }
  return [...keywords];
}

function normalizeDomains(list: readonly string[]): string[] {
  const domains = new Set<string>();
  for (const raw of list) {
    const domain = normalizeDomain(raw);
    if (domain === null) {
      throw badRequest(
        'Allowed domains must be domain names like shop.example.com.',
        MODERATION_POLICY_ERROR_CODES.allowedDomainInvalid,
        { domain: raw },
      );
    }
    domains.add(domain);
  }
  if (domains.size > MAX_ALLOWED_DOMAINS) {
    throw badRequest(
      `At most ${MAX_ALLOWED_DOMAINS} allowed domains.`,
      MODERATION_POLICY_ERROR_CODES.allowedDomainsLimit,
      { max: MAX_ALLOWED_DOMAINS },
    );
  }
  return [...domains];
}

/**
 * The policy after `patch` (fields not sent are kept; lists replace). Pure;
 * `patch.rules` lists must already be normalised (`normalizeRulesPatch`).
 */
export function applyPolicyPatch(
  current: ModerationPolicy,
  patch: UpdateModerationPolicyDto,
): ModerationPolicy {
  const { rules } = patch;
  const categories = {} as Record<ModerationCategory, CategoryRule>;
  for (const category of MODERATION_CATEGORIES) {
    const rule = current.categories[category];
    const change = patch.categories?.[category];
    categories[category] = {
      action: change?.action ?? rule.action,
    };
  }
  return {
    workspaceId: current.workspaceId,
    mode: patch.mode ?? current.mode,
    confidenceThreshold:
      patch.confidenceThreshold ?? current.confidenceThreshold,
    aiContextLevel: patch.aiContextLevel ?? current.aiContextLevel,
    categories,
    rules: {
      blockedKeywords: rules?.blockedKeywords ?? current.rules.blockedKeywords,
      blockUrls: rules?.blockUrls ?? current.rules.blockUrls,
      blockPhoneNumbers:
        rules?.blockPhoneNumbers ?? current.rules.blockPhoneNumbers,
      allowedDomains: rules?.allowedDomains ?? current.rules.allowedDomains,
      actions: {
        keyword: rules?.actions?.keyword ?? current.rules.actions.keyword,
        url: rules?.actions?.url ?? current.rules.actions.url,
        phone: rules?.actions?.phone ?? current.rules.actions.phone,
      },
    },
  };
}

const planFeatureUnavailable = (message: string, feature: string) =>
  new ConflictException({
    message,
    error: 'Conflict',
    code: MODERATION_POLICY_ERROR_CODES.planFeatureUnavailable,
    details: { feature },
  });

/**
 * D4 gating of the static rules (409 `PLAN_FEATURE_UNAVAILABLE` `details { feature }`): adding a
 * keyword needs `customBlocklist`; switching the URL / phone rule on needs `autoHideScams`. A
 * downgraded workspace may still remove keywords, switch rules off and edit the rest. D8: changing
 * the AI analysis level needs that level's plan flag (`AI_CONTEXT_LEVEL_FEATURE`); a saved level
 * the plan dropped may stay (the worker sends less, `effectiveContextLevel`).
 */
export function assertRulesPatchAllowed(
  current: ModerationPolicy,
  next: ModerationPolicy,
  features: PolicyPlanFeatures,
): void {
  const stored = new Set(current.rules.blockedKeywords);
  if (
    !features.customBlocklist &&
    next.rules.blockedKeywords.some((k) => !stored.has(k))
  ) {
    throw planFeatureUnavailable(
      'Custom blocked keywords are not included in your plan. Upgrade to Growth or Pro to add them.',
      'customBlocklist',
    );
  }
  const switchedOnRule =
    (next.rules.blockUrls && !current.rules.blockUrls) ||
    (next.rules.blockPhoneNumbers && !current.rules.blockPhoneNumbers);
  if (!features.autoHideScams && switchedOnRule) {
    throw planFeatureUnavailable(
      'Link and phone number blocking needs an active plan.',
      'autoHideScams',
    );
  }
  const level = next.aiContextLevel;
  if (
    level !== current.aiContextLevel &&
    !features[AI_CONTEXT_LEVEL_FEATURE[level]]
  ) {
    throw planFeatureUnavailable(
      'This AI analysis option is not included in your plan. Upgrade to use it.',
      AI_CONTEXT_LEVEL_FEATURE[level],
    );
  }
}

/** `true` when both lists hold the same values in the same order. */
const sameList = (a: readonly string[], b: readonly string[]) =>
  a.length === b.length && a.every((v, i) => v === b[i]);

/** `true` when both policies store the same values. */
export function samePolicy(a: ModerationPolicy, b: ModerationPolicy): boolean {
  if (
    a.mode !== b.mode ||
    a.confidenceThreshold !== b.confidenceThreshold ||
    a.aiContextLevel !== b.aiContextLevel ||
    a.rules.blockUrls !== b.rules.blockUrls ||
    a.rules.blockPhoneNumbers !== b.rules.blockPhoneNumbers ||
    !sameList(a.rules.blockedKeywords, b.rules.blockedKeywords) ||
    !sameList(a.rules.allowedDomains, b.rules.allowedDomains) ||
    RULE_KINDS.some((k) => a.rules.actions[k] !== b.rules.actions[k])
  ) {
    return false;
  }
  return MODERATION_CATEGORIES.every((c) => {
    const x = a.categories[c];
    const y = b.categories[c];
    return x.action === y.action;
  });
}

/** Policy → the flat columns of `moderation_policies` (without the key and timestamps). */
export function policyColumns(
  policy: ModerationPolicy,
): Partial<ModerationPolicyRow> {
  const values: Record<string, unknown> = {
    mode: policy.mode,
    confidenceThreshold: policy.confidenceThreshold,
    aiContextLevel: policy.aiContextLevel,
    blockedKeywords: policy.rules.blockedKeywords,
    blockUrls: policy.rules.blockUrls,
    blockPhoneNumbers: policy.rules.blockPhoneNumbers,
    allowedDomains: policy.rules.allowedDomains,
    keywordRuleAction: policy.rules.actions.keyword,
    urlRuleAction: policy.rules.actions.url,
    phoneRuleAction: policy.rules.actions.phone,
  };
  for (const category of MODERATION_CATEGORIES) {
    const key = MODERATION_CATEGORY_KEYS[category];
    const rule = policy.categories[category];
    values[`${key}Action`] = rule.action;
  }
  return values as Partial<ModerationPolicyRow>;
}

/** Stored row → API body. */
export function toPolicyResponse(
  row: ModerationPolicyRow,
  features: PolicyPlanFeatures,
): ModerationPolicyResponse {
  return {
    ...toModerationPolicy(row),
    keywordRulesAvailable: features.customBlocklist,
    urlPhoneRulesAvailable: features.autoHideScams,
    aiContextLevelsAvailable: availableContextLevels(features),
    updatedAt: row.updatedAt,
  };
}
