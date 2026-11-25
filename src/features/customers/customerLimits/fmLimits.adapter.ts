import type { FmLimits, FmLimitsResponse } from './fmLimits.types';

export const EMPTY_FM_LIMITS: FmLimits = { asOf: null, groups: [] };

/**
 * Keeps the groups and their limits in the order of the response and gives each a key. The
 * position is part of the key, so two entries with the same name stay apart.
 */
export function mapFmLimitsResponse(response: FmLimitsResponse): FmLimits {
  return {
    asOf: response.asOf ?? null,
    groups: (response.groups ?? []).map((group, groupIndex) => ({
      ...group,
      key: `${groupIndex}:${group.limitType}:${group.scope}`,
      limits: (group.limits ?? []).map((limit, limitIndex) => ({
        ...limit,
        key: `${limitIndex}:${limit.name}`,
      })),
    })),
  };
}
