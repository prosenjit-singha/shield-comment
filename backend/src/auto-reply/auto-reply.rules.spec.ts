import { describe, expect, it } from 'vitest';
import {
  type MatchableTemplate,
  matchTemplate,
  normalizePhrases,
  replyIn,
} from './auto-reply.rules.js';

const template = (
  patch: Partial<MatchableTemplate> & Pick<MatchableTemplate, 'category'>,
): MatchableTemplate => ({
  phrases: [],
  replyEn: 'Visit our website',
  replyBn: null,
  enabled: true,
  ...patch,
});

const safeAll = template({ category: 'SAFE_INQUIRY' });
const address = template({
  category: 'SAFE_INQUIRY',
  phrases: normalizePhrases(['Address kothai', 'home delivery', '  ']),
});
const scam = template({ category: 'SCAM_PHISHING' });
const templates = [safeAll, address, scam];

describe('auto-reply matchTemplate', () => {
  it('normalises phrases (case, spaces, empties, repeats)', () => {
    expect(normalizePhrases([' Home  Delivery ', 'home delivery', ''])).toEqual(
      ['home delivery'],
    );
  });

  it('matches a different sentence with the same meaning', () => {
    expect(
      matchTemplate(
        templates,
        'SAFE_INQUIRY',
        'Apnader shoper ADDRESS kothai?',
      ),
    ).toBe(address);
    expect(
      matchTemplate(templates, 'SAFE_INQUIRY', 'Home delivery hobe?'),
    ).toBe(address);
  });

  it('a phrase match beats an earlier catch-all; otherwise the catch-all', () => {
    expect(matchTemplate(templates, 'SAFE_INQUIRY', 'dam koto?')).toBe(safeAll);
  });

  it('works for non-safe results and needs the same result', () => {
    expect(matchTemplate(templates, 'SCAM_PHISHING', 'send money')).toBe(scam);
    expect(matchTemplate([address], 'SCAM_PHISHING', 'address kothai')).toBe(
      null,
    );
  });

  it('skips a switched-off template', () => {
    const off = { ...address, enabled: false };
    expect(
      matchTemplate([off, safeAll], 'SAFE_INQUIRY', 'address kothai'),
    ).toBe(safeAll);
    expect(matchTemplate([off], 'SAFE_INQUIRY', 'address kothai')).toBe(null);
  });
});

describe('auto-reply replyIn', () => {
  const both = { replyEn: 'Hi', replyBn: 'হাই' };
  it('picks the comment language, else the other text', () => {
    expect(replyIn(both, 'en')).toBe('Hi');
    expect(replyIn(both, 'bn')).toBe('হাই');
    expect(replyIn(both, 'banglish')).toBe('হাই');
    expect(replyIn({ replyEn: 'Hi', replyBn: null }, 'banglish')).toBe('Hi');
    expect(replyIn({ replyEn: null, replyBn: 'হাই' }, 'en')).toBe('হাই');
  });
});
