import { parseIsoDate } from '@/i18n/dateFormats';
import type { FmLimits, FmLimitsResponse } from './fmLimits.types';

export const EMPTY_FM_LIMITS: FmLimits = { asOf: null, groups: [] };

/** The calendar day at the start of `value`, so a time sent after the day is left out. */
function toIsoDay(value: unknown): string | null {
  if (typeof value !== 'string') return null;

  const day = value.slice(0, 10);
  return parseIsoDate(day) ? day : null;
}

/** An amount that was left out, or is anything but a number, counts as missing. */
function toAmount(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) ? value : null;
}

/**
 * Keeps the groups and their limits in the order of the response and gives each a key. The
 * position is part of the key, so two entries with the same name stay apart. A field left out of
 * the response is treated like an empty one, so the screen never shows a broken value for it.
 */
export function mapFmLimitsResponse(response: FmLimitsResponse): FmLimits {
  return {
    asOf: toIsoDay(response.asOf),
    groups: (response.groups ?? []).map((group, groupIndex) => ({
      ...group,
      grantedTotal: toAmount(group.grantedTotal),
      utilizedTotal: toAmount(group.utilizedTotal),
      totalCurrency: group.totalCurrency ?? '',
      key: `${groupIndex}:${group.limitType}:${group.scope}`,
      limits: (group.limits ?? []).map((limit, limitIndex) => ({
        ...limit,
        granted: toAmount(limit.granted),
        utilized: toAmount(limit.utilized),
        key: `${limitIndex}:${limit.name}`,
      })),
    })),
  };
}
