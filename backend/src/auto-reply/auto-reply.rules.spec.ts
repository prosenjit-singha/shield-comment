import { describe, expect, it } from 'vitest';
import { matchTemplate, normalizePhrases } from './auto-reply.rules.js';

const address = {
  category: 'SAFE_INQUIRY' as const,
  phrases: normalizePhrases(['Address kothai', 'home delivery', '  ']),
  replyText: 'Visit our website',
};
const safeAll = {
  category: 'SAFE_INQUIRY' as const,
  phrases: [],
  replyText: 'Thanks!',
};
const scam = {
  category: 'SCAM_PHISHING' as const,
  phrases: [],
  replyText: 'Beware of fake bKash numbers',
};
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
});
