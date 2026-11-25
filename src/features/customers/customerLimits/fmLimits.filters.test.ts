import { describe, expect, it } from 'vitest';
import { fmLimitsResponseFixture } from '@/dev/fmLimits/fmLimits.fixture';
import { mapFmLimitsResponse } from './fmLimits.adapter';
import { ALL_FM_LIMIT_TYPES, filterFmLimitGroups } from './fmLimits.filters';
import type { FmLimitGroup } from './fmLimits.types';

const { groups } = mapFmLimitsResponse(fmLimitsResponseFixture);

const names = (shown: readonly FmLimitGroup[]) =>
  shown.map((group) => `${group.limitType}/${group.scope}`);

describe('filterFmLimitGroups', () => {
  it('shows every group, in the order they arrived, when no type is chosen', () => {
    expect(filterFmLimitGroups(groups, ALL_FM_LIMIT_TYPES)).toEqual(groups);
  });

  it('shows the local and the global group of the one chosen type', () => {
    expect(names(filterFmLimitGroups(groups, ['PRE_SETTLEMENT']))).toEqual([
      'PRE_SETTLEMENT/LOCAL',
      'PRE_SETTLEMENT/GLOBAL',
    ]);
  });

  it('keeps the order the groups arrived in, not the order the types were chosen in', () => {
    expect(names(filterFmLimitGroups(groups, ['MONEY_MARKET', 'SETTLEMENT']))).toEqual([
      'SETTLEMENT/LOCAL',
      'SETTLEMENT/GLOBAL',
      'MONEY_MARKET/LOCAL',
      'MONEY_MARKET/GLOBAL',
    ]);
  });

  it('shows the same groups for every type chosen as for none', () => {
    expect(filterFmLimitGroups(groups, ['SETTLEMENT', 'PRE_SETTLEMENT', 'MONEY_MARKET'])).toEqual(
      filterFmLimitGroups(groups, ALL_FM_LIMIT_TYPES),
    );
  });

  it('shows a group of a type without a chip only when no type is chosen', () => {
    const [first] = groups;
    if (!first) throw new Error('The example response has no group.');
    const withOther = [...groups, { ...first, key: 'other', limitType: 'OTHER' }];

    expect(names(filterFmLimitGroups(withOther, ALL_FM_LIMIT_TYPES))).toContain('OTHER/LOCAL');
    expect(names(filterFmLimitGroups(withOther, ['SETTLEMENT']))).not.toContain('OTHER/LOCAL');
  });
});
