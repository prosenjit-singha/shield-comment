import 'reflect-metadata';
import { BadRequestException, ConflictException } from '@nestjs/common';
import { plainToInstance } from 'class-transformer';
import { validate, type ValidationError } from 'class-validator';
import { UpdateModerationPolicyDto } from './dto/moderation-policy.dto.js';
import {
  applyPolicyPatch,
  assertRulesPatchAllowed,
  availableContextLevels,
  effectiveContextLevel,
  isEmptyPolicyPatch,
  normalizeRulesPatch,
  policyColumns,
  samePolicy,
} from './moderation-policy.rules.js';
import { defaultModerationPolicy } from './moderation.queries.js';

const WS = '019a0000-0000-7000-8000-000000000001';

/** Same options as the global ValidationPipe (src/app.setup.ts). */
async function check(plain: Record<string, unknown>) {
  const dto = plainToInstance(UpdateModerationPolicyDto, plain);
  const errors = await validate(dto, {
    whitelist: true,
    forbidNonWhitelisted: true,
    forbidUnknownValues: false,
  });
  return { dto, fields: errors.flatMap((e) => paths(e)) };
}

function paths(error: ValidationError, prefix = ''): string[] {
  const path = prefix ? `${prefix}.${error.property}` : error.property;
  const own = error.constraints ? [path] : [];
  return [...own, ...(error.children ?? []).flatMap((c) => paths(c, path))];
}

describe('UpdateModerationPolicyDto', () => {
  it('accepts a full valid body', async () => {
    const { fields } = await check({
      mode: 'REVIEW',
      confidenceThreshold: 0.875,
      aiContextLevel: 'post_caption',
      categories: {
        SAFE_INQUIRY: { action: 'NONE' },
        SCAM_PHISHING: { action: 'DELETE' },
      },
    });
    expect(fields).toEqual([]);
  });

  it('accepts an empty body (the service answers 400 "nothing to update")', async () => {
    expect((await check({})).fields).toEqual([]);
  });

  it.each([
    [{ mode: 'auto' }, 'mode'],
    [{ mode: null }, 'mode'],
    [{ confidenceThreshold: 0.49 }, 'confidenceThreshold'],
    [{ confidenceThreshold: 1.01 }, 'confidenceThreshold'],
    [{ confidenceThreshold: 0.8125 }, 'confidenceThreshold'],
    [{ confidenceThreshold: '0.9' }, 'confidenceThreshold'],
    [{ confidenceThreshold: null }, 'confidenceThreshold'],
    [{ aiContextLevel: 'everything' }, 'aiContextLevel'],
    [{ categories: [] }, 'categories'],
    [{ categories: { UNKNOWN: { action: 'HIDE' } } }, 'categories.UNKNOWN'],
    [{ categories: { SCAM_PHISHING: null } }, 'categories.SCAM_PHISHING'],
    [
      { categories: { SCAM_PHISHING: { action: 'BAN' } } },
      'categories.SCAM_PHISHING.action',
    ],
    // Auto-replies moved to the auto-reply module (AR-T1): the old fields are unknown now.
    [
      { categories: { SCAM_PHISHING: { autoReply: true } } },
      'categories.SCAM_PHISHING.autoReply',
    ],
    [
      { categories: { SCAM_PHISHING: { extra: 1 } } },
      'categories.SCAM_PHISHING.extra',
    ],
    [{ workspaceId: WS }, 'workspaceId'],
    [{ updatedAt: '2026-11-19' }, 'updatedAt'],
  ])('%j → 400 on %s', async (body, field) => {
    expect((await check(body)).fields).toContain(field);
  });

  it('accepts the range ends', async () => {
    for (const confidenceThreshold of [0.5, 1, 0.8]) {
      expect((await check({ confidenceThreshold })).fields).toEqual([]);
    }
  });
});

describe('policy patch rules', () => {
  const base = () => defaultModerationPolicy(WS);

  it('isEmptyPolicyPatch', () => {
    expect(isEmptyPolicyPatch({})).toBe(true);
    expect(isEmptyPolicyPatch({ categories: {} })).toBe(true);
    expect(isEmptyPolicyPatch({ categories: { SAFE_INQUIRY: {} } })).toBe(true);
    expect(isEmptyPolicyPatch({ mode: 'AUTO' })).toBe(false);
    expect(
      isEmptyPolicyPatch({ categories: { SAFE_INQUIRY: { action: 'HIDE' } } }),
    ).toBe(false);
  });

  it('applyPolicyPatch keeps unsent fields', () => {
    const current = base();
    const next = applyPolicyPatch(current, {
      confidenceThreshold: 0.9,
      categories: { SCAM_PHISHING: { action: 'DELETE' } },
    });
    expect(next.mode).toBe('AUTO');
    expect(next.confidenceThreshold).toBe(0.9);
    expect(next.aiContextLevel).toBe('comment_only');
    expect(next.categories.SAFE_INQUIRY).toEqual({ action: 'NONE' });
    expect(next.categories.SCAM_PHISHING.action).toBe('DELETE');
    expect(next.categories.ABUSIVE_TOXIC).toEqual(
      current.categories.ABUSIVE_TOXIC,
    );
    // The input is not mutated.
    expect(current.categories.SCAM_PHISHING.action).toBe('HIDE');
  });

  it('samePolicy: no-op patches compare equal', () => {
    const current = base();
    expect(
      samePolicy(current, applyPolicyPatch(current, { mode: 'AUTO' })),
    ).toBe(true);
    expect(
      samePolicy(
        current,
        applyPolicyPatch(current, {
          confidenceThreshold: 0.8,
          categories: { SCAM_PHISHING: { action: 'HIDE' } },
        }),
      ),
    ).toBe(true);
    expect(
      samePolicy(current, applyPolicyPatch(current, { mode: 'REVIEW' })),
    ).toBe(false);
    expect(
      samePolicy(
        current,
        applyPolicyPatch(current, {
          categories: { ABUSIVE_TOXIC: { action: 'DELETE' } },
        }),
      ),
    ).toBe(false);
  });

  it('policyColumns flattens every category', () => {
    const columns = policyColumns(base());
    expect(columns).toMatchObject({
      mode: 'AUTO',
      confidenceThreshold: 0.8,
      aiContextLevel: 'comment_only',
      safeInquiryAction: 'NONE',
      scamPhishingAction: 'HIDE',
    });
    expect(columns).toMatchObject({
      blockedKeywords: [],
      blockUrls: false,
      blockPhoneNumbers: false,
      allowedDomains: [],
      keywordRuleAction: 'HIDE',
      urlRuleAction: 'HIDE',
      phoneRuleAction: 'HIDE',
    });
    expect(Object.keys(columns)).toHaveLength(3 + 5 + 7);
  });
});

describe('static rules (M6-T1, D2/D4/D5/D6)', () => {
  const base = () => defaultModerationPolicy(WS);
  const codeOf = (fn: () => unknown) => {
    try {
      fn();
    } catch (e) {
      const error = e as BadRequestException;
      return { status: error.getStatus(), ...(error.getResponse() as object) };
    }
    throw new Error('did not throw');
  };

  it('DTO accepts a full rules body', async () => {
    const { fields } = await check({
      rules: {
        blockedKeywords: ['bkash', 'বিকাশ নম্বর'],
        blockUrls: true,
        blockPhoneNumbers: false,
        allowedDomains: ['shop.example.com'],
        actions: { keyword: 'DELETE', url: 'HIDE', phone: 'HIDE' },
      },
    });
    expect(fields).toEqual([]);
  });

  it.each([
    [{ rules: [] }, 'rules'],
    [{ rules: null }, 'rules'],
    [{ rules: { blockedKeywords: 'bkash' } }, 'rules.blockedKeywords'],
    [{ rules: { blockedKeywords: ['ok', 5] } }, 'rules.blockedKeywords'],
    [{ rules: { blockedKeywords: null } }, 'rules.blockedKeywords'],
    [{ rules: { blockUrls: 'true' } }, 'rules.blockUrls'],
    [{ rules: { blockPhoneNumbers: null } }, 'rules.blockPhoneNumbers'],
    [{ rules: { allowedDomains: [null] } }, 'rules.allowedDomains'],
    [{ rules: { actions: { keyword: 'NONE' } } }, 'rules.actions.keyword'],
    [{ rules: { actions: { email: 'HIDE' } } }, 'rules.actions.email'],
    [{ rules: { regex: ['.*'] } }, 'rules.regex'],
  ])('%j → 400 on %s', async (body, field) => {
    expect((await check(body)).fields).toContain(field);
  });

  it('isEmptyPolicyPatch looks inside rules and rules.actions', () => {
    expect(isEmptyPolicyPatch({ rules: {} })).toBe(true);
    expect(isEmptyPolicyPatch({ rules: { actions: {} } })).toBe(true);
    expect(isEmptyPolicyPatch({ rules: { blockedKeywords: [] } })).toBe(false);
    expect(isEmptyPolicyPatch({ rules: { actions: { url: 'DELETE' } } })).toBe(
      false,
    );
  });

  it('normalizeRulesPatch: NFKC + lower-case + whitespace, de-duplicated, Bangla as typed', () => {
    expect(
      normalizeRulesPatch({
        blockedKeywords: [
          '  Free   BKASH ',
          'free bkash',
          'ＢＫＡＳＨ',
          'বিকাশ  নম্বর',
          'bkash',
        ],
        allowedDomains: ['WWW.Shop.com', 'shop.com', 'daraz.com.bd'],
        blockUrls: true,
      }),
    ).toEqual({
      blockedKeywords: ['free bkash', 'bkash', 'বিকাশ নম্বর'],
      allowedDomains: ['shop.com', 'daraz.com.bd'],
      blockUrls: true,
    });
    expect(normalizeRulesPatch({ blockedKeywords: [] })).toEqual({
      blockedKeywords: [],
    });
  });

  it.each([
    [
      { blockedKeywords: ['ok', '   '] },
      'BLOCKED_KEYWORD_INVALID',
      { keyword: '   ' },
    ],
    [
      { blockedKeywords: ['x'.repeat(51)] },
      'BLOCKED_KEYWORD_INVALID',
      { keyword: 'x'.repeat(51) },
    ],
    [
      { blockedKeywords: Array.from({ length: 201 }, (_, i) => `k${i}`) },
      'BLOCKED_KEYWORDS_LIMIT',
      { max: 200 },
    ],
    [
      { allowedDomains: ['https://x.com'] },
      'ALLOWED_DOMAIN_INVALID',
      { domain: 'https://x.com' },
    ],
    [
      { allowedDomains: Array.from({ length: 21 }, (_, i) => `d${i}.com`) },
      'ALLOWED_DOMAINS_LIMIT',
      { max: 20 },
    ],
  ])('case %#: 400 with a code', (rules, code, details) => {
    expect(codeOf(() => normalizeRulesPatch(rules))).toMatchObject({
      status: 400,
      code,
      details,
    });
  });

  it('limits count after de-duplication and code points (50 Bangla code points ok)', () => {
    // 200 distinct + a case variant of one of them = 200 after de-duplication.
    const keywords = [...Array.from({ length: 200 }, (_, i) => `k${i}`), 'K0'];
    expect(
      normalizeRulesPatch({ blockedKeywords: keywords }).blockedKeywords,
    ).toHaveLength(200);
    expect(
      normalizeRulesPatch({ blockedKeywords: ['ক'.repeat(50)] })
        .blockedKeywords,
    ).toEqual(['ক'.repeat(50)]);
  });

  it('applyPolicyPatch replaces lists, merges actions; samePolicy compares rules', () => {
    const current = base();
    const next = applyPolicyPatch(current, {
      rules: {
        blockedKeywords: ['bkash'],
        blockPhoneNumbers: true,
        actions: { phone: 'DELETE' },
      },
    });
    expect(next.rules).toEqual({
      blockedKeywords: ['bkash'],
      blockUrls: false,
      blockPhoneNumbers: true,
      allowedDomains: [],
      actions: { keyword: 'HIDE', url: 'HIDE', phone: 'DELETE' },
    });
    expect(samePolicy(current, next)).toBe(false);
    expect(
      samePolicy(
        next,
        applyPolicyPatch(next, { rules: { blockedKeywords: ['bkash'] } }),
      ),
    ).toBe(true);
    expect(
      samePolicy(
        next,
        applyPolicyPatch(next, { rules: { actions: { url: 'DELETE' } } }),
      ),
    ).toBe(false);
    expect(
      samePolicy(
        next,
        applyPolicyPatch(next, { rules: { allowedDomains: ['a.com'] } }),
      ),
    ).toBe(false);
  });

  describe('assertRulesPatchAllowed (D4)', () => {
    const starter = {
      customBlocklist: false,
      autoHideScams: true,
      aiContextCommentOnly: true,
      aiContextPageName: false,
      aiContextPostCaption: false,
    };
    const none = { ...starter, autoHideScams: false };
    const growth = { ...starter, customBlocklist: true };
    const run =
      (
        current: ReturnType<typeof base>,
        rules: Parameters<typeof applyPolicyPatch>[1]['rules'],
        features: typeof starter,
      ) =>
      () =>
        assertRulesPatchAllowed(
          current,
          applyPolicyPatch(current, { rules }),
          features,
        );

    it('adding a keyword needs customBlocklist', () => {
      expect(
        codeOf(run(base(), { blockedKeywords: ['bkash'] }, starter)),
      ).toMatchObject({
        status: 409,
        code: 'PLAN_FEATURE_UNAVAILABLE',
        details: { feature: 'customBlocklist' },
      });
      expect(run(base(), { blockedKeywords: ['bkash'] }, growth)).not.toThrow();
    });

    it('a downgraded workspace may remove keywords and keep the rest', () => {
      const current = applyPolicyPatch(base(), {
        rules: { blockedKeywords: ['a', 'b'] },
      });
      expect(run(current, { blockedKeywords: ['b'] }, none)).not.toThrow();
      expect(run(current, { blockedKeywords: [] }, none)).not.toThrow();
      expect(run(current, { blockedKeywords: ['b', 'c'] }, none)).toThrow(
        ConflictException,
      );
    });

    it('URL / phone on needs autoHideScams (every live plan); off, domains, actions never gated', () => {
      for (const rules of [{ blockUrls: true }, { blockPhoneNumbers: true }]) {
        expect(codeOf(run(base(), rules, none))).toMatchObject({
          code: 'PLAN_FEATURE_UNAVAILABLE',
          details: { feature: 'autoHideScams' },
        });
        expect(run(base(), rules, starter)).not.toThrow();
      }
      const on = applyPolicyPatch(base(), {
        rules: { blockUrls: true, blockPhoneNumbers: true },
      });
      expect(run(on, { blockUrls: true }, none)).not.toThrow();
      expect(
        run(on, { blockUrls: false, blockPhoneNumbers: false }, none),
      ).not.toThrow();
      expect(
        run(
          base(),
          { allowedDomains: ['a.com'], actions: { url: 'DELETE' } },
          none,
        ),
      ).not.toThrow();
    });
  });
});

describe('D8 AI analysis levels per plan', () => {
  const codeOf = (fn: () => unknown) => {
    try {
      fn();
    } catch (e) {
      const error = e as ConflictException;
      return { status: error.getStatus(), ...(error.getResponse() as object) };
    }
    throw new Error('did not throw');
  };
  const flags = (
    commentOnly: boolean,
    pageName: boolean,
    caption: boolean,
  ) => ({
    customBlocklist: false,
    autoHideScams: true,
    aiContextCommentOnly: commentOnly,
    aiContextPageName: pageName,
    aiContextPostCaption: caption,
  });
  const starter = flags(true, false, false);
  const growth = flags(true, true, false);
  const pro = flags(true, true, true);
  const none = flags(false, false, false);

  it('lists the levels the plan offers', () => {
    expect(availableContextLevels(starter)).toEqual(['comment_only']);
    expect(availableContextLevels(growth)).toEqual([
      'comment_only',
      'page_name',
    ]);
    expect(availableContextLevels(pro)).toEqual([
      'comment_only',
      'page_name',
      'post_caption',
    ]);
    expect(availableContextLevels(none)).toEqual([]);
  });

  it('effective level: kept while offered, drops to the richest offered level below, never rises', () => {
    expect(effectiveContextLevel('post_caption', pro)).toBe('post_caption');
    expect(effectiveContextLevel('post_caption', growth)).toBe('page_name');
    expect(effectiveContextLevel('post_caption', starter)).toBe('comment_only');
    expect(effectiveContextLevel('page_name', none)).toBe('comment_only');
    expect(effectiveContextLevel('comment_only', pro)).toBe('comment_only');
    // Pro without page name but with caption: caption still allowed.
    expect(
      effectiveContextLevel('post_caption', flags(true, false, true)),
    ).toBe('post_caption');
  });

  it('changing to a level the plan lacks → 409 with its flag; a kept stale level is fine', () => {
    const current = defaultModerationPolicy(WS);
    const to =
      (level: 'page_name' | 'post_caption' | 'comment_only', f: typeof pro) =>
      () =>
        assertRulesPatchAllowed(
          current,
          applyPolicyPatch(current, { aiContextLevel: level }),
          f,
        );
    expect(codeOf(to('page_name', starter))).toMatchObject({
      status: 409,
      code: 'PLAN_FEATURE_UNAVAILABLE',
      details: { feature: 'aiContextPageName' },
    });
    expect(codeOf(to('post_caption', growth))).toMatchObject({
      details: { feature: 'aiContextPostCaption' },
    });
    expect(to('page_name', growth)).not.toThrow();
    expect(to('post_caption', pro)).not.toThrow();
    // Same level re-sent on a downgraded plan: not a change, not gated.
    const stale = applyPolicyPatch(current, { aiContextLevel: 'post_caption' });
    expect(() =>
      assertRulesPatchAllowed(
        stale,
        applyPolicyPatch(stale, { mode: 'REVIEW' }),
        starter,
      ),
    ).not.toThrow();
  });
});
