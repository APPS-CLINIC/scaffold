import { describe, expect, it } from 'vitest';
import { isUsageRangeValid, lastUsageDay, usageRangeRule } from './usageRange';

/** A rule's limits and defaults as the service takes them. */
function texts(period: 'day' | 'month' | 'year', today: Date) {
  const rule = usageRangeRule(period, lastUsageDay(today));
  return [rule.first, rule.last, rule.defaultFrom, rule.defaultTo].map(rule.toText);
}

describe('usageRangeRule', () => {
  it('counts every period from yesterday', () => {
    const today = new Date(2026, 11, 16, 9, 30);
    expect(texts('day', today)).toEqual(['2025-12-16', '2026-12-15', '2026-11-15', '2026-12-15']);
    expect(texts('month', today)).toEqual(['2021-12', '2026-12', '2025-12', '2026-12']);
    expect(texts('year', today)).toEqual(['2021', '2026', '2024', '2026']);
  });

  it('ends with the last year on the first of January', () => {
    const today = new Date(2027, 0, 1, 8);
    expect(texts('day', today)).toEqual(['2026-01-01', '2026-12-31', '2026-12-01', '2026-12-31']);
    expect(texts('month', today)).toEqual(['2021-12', '2026-12', '2025-12', '2026-12']);
    expect(texts('year', today)).toEqual(['2021', '2026', '2024', '2026']);
  });
});

describe('isUsageRangeValid', () => {
  const rule = usageRangeRule('month', new Date(2026, 11, 15));

  it('takes a range within the limits, the start not after the end', () => {
    expect(isUsageRangeValid(rule, new Date(2021, 11, 31, 23), new Date(2026, 11, 1))).toBe(true);
    expect(isUsageRangeValid(rule, new Date(2026, 5, 1), new Date(2026, 5, 20))).toBe(true);
  });

  it('refuses an empty picker, a reversed range or a period beyond the limits', () => {
    expect(isUsageRangeValid(rule, null, new Date(2026, 5, 1))).toBe(false);
    expect(isUsageRangeValid(rule, new Date(2026, 6, 1), new Date(2026, 5, 1))).toBe(false);
    expect(isUsageRangeValid(rule, new Date(2021, 10, 30), new Date(2026, 5, 1))).toBe(false);
    expect(isUsageRangeValid(rule, new Date(2026, 5, 1), new Date(2027, 0, 1))).toBe(false);
  });
});
