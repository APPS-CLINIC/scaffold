import { describe, expect, it } from 'vitest';
import { fmLimitsResponseFixture } from '@/dev/fmLimits/fmLimits.fixture';
import { mapFmLimitsResponse } from './fmLimits.adapter';
import type { FmLimitsResponse } from './fmLimits.types';

describe('mapFmLimitsResponse', () => {
  it('keeps the groups and their limits in the order of the response', () => {
    const limits = mapFmLimitsResponse(fmLimitsResponseFixture);

    expect(limits.asOf).toBe('2026-06-12');
    expect(limits.groups.map((group) => `${group.limitType}/${group.scope}`)).toEqual([
      'SETTLEMENT/LOCAL',
      'SETTLEMENT/GLOBAL',
      'PRE_SETTLEMENT/LOCAL',
      'PRE_SETTLEMENT/GLOBAL',
      'MONEY_MARKET/LOCAL',
      'MONEY_MARKET/GLOBAL',
    ]);
    expect(limits.groups[0]?.limits.map((limit) => limit.name)).toEqual([
      'Today',
      'Tomorrow',
      'SPOT',
      '>SPOT',
    ]);
  });

  it('does not sort: a response in another order stays in that order', () => {
    const response: FmLimitsResponse = {
      asOf: null,
      groups: [...fmLimitsResponseFixture.groups].reverse().map((group) => ({
        ...group,
        limits: [...group.limits].reverse(),
      })),
    };

    const limits = mapFmLimitsResponse(response);

    expect(limits.groups[0]).toMatchObject({ limitType: 'MONEY_MARKET', scope: 'GLOBAL' });
    expect(limits.groups[0]?.limits[0]?.name).toBe('>10Y');
  });

  it('gives every group and every limit of a group its own key', () => {
    const [first] = fmLimitsResponseFixture.groups;
    if (!first) throw new Error('The example response has no group.');
    const sameName = { ...first.limits[0], name: 'SPOT' } as (typeof first.limits)[number];

    const limits = mapFmLimitsResponse({
      asOf: null,
      groups: [
        { ...first, limits: [sameName, sameName] },
        { ...first, limits: [] },
      ],
    });

    expect(new Set(limits.groups.map((group) => group.key)).size).toBe(2);
    expect(new Set(limits.groups[0]?.limits.map((limit) => limit.key)).size).toBe(2);
  });

  it('reads an answer without groups, or a group without limits, as empty', () => {
    const [first] = fmLimitsResponseFixture.groups;
    const withoutLists = {
      groups: [{ ...first, limits: undefined }],
    } as unknown as FmLimitsResponse;

    expect(mapFmLimitsResponse({} as FmLimitsResponse)).toEqual({ asOf: null, groups: [] });
    expect(mapFmLimitsResponse(withoutLists).groups[0]?.limits).toEqual([]);
  });

  it('reads an amount or a currency left out of the answer as missing', () => {
    const response = {
      asOf: '2026-06-12',
      groups: [
        {
          limitType: 'SETTLEMENT',
          scope: 'LOCAL',
          limits: [{ name: 'Today', currency: 'EUR', utilized: '12' }],
        },
      ],
    } as unknown as FmLimitsResponse;

    const [group] = mapFmLimitsResponse(response).groups;

    expect(group).toMatchObject({ grantedTotal: null, utilizedTotal: null, totalCurrency: '' });
    expect(group?.limits[0]).toMatchObject({ granted: null, utilized: null });
  });

  it('keeps the day of a date sent with a time, and no day for anything that is not a date', () => {
    const asOf = (value: unknown) =>
      mapFmLimitsResponse({ asOf: value, groups: [] } as FmLimitsResponse).asOf;

    expect(asOf('2026-06-12T08:30:00')).toBe('2026-06-12');
    expect(asOf('12.06.2026')).toBeNull();
    expect(asOf('2026-02-31')).toBeNull();
    expect(asOf(20260612)).toBeNull();
  });
});
