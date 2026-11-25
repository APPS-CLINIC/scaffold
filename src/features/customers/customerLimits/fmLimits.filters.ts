import type { FmLimitGroup, FmLimitType } from './fmLimits.types';

/** The limit types the screen is narrowed to; none chosen means every type. */
export type FmLimitTypeSelection = readonly FmLimitType[];

export const ALL_FM_LIMIT_TYPES: FmLimitTypeSelection = [];

/**
 * The groups of the chosen limit types, in the order they arrived. Choosing every type shows
 * the same groups as choosing none.
 */
export function filterFmLimitGroups(
  groups: readonly FmLimitGroup[],
  selection: FmLimitTypeSelection,
): readonly FmLimitGroup[] {
  if (selection.length === 0) return groups;

  const chosen: readonly string[] = selection;
  return groups.filter((group) => chosen.includes(group.limitType));
}
