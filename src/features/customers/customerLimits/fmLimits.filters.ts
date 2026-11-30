import type { FmLimitGroup, FmLimitType } from './fmLimits.types';

/** The limit types the screen is narrowed to; none chosen means every type. */
export type FmLimitTypeSelection = readonly FmLimitType[];

export const ALL_FM_LIMIT_TYPES: FmLimitTypeSelection = [];

/**
 * The groups of the chosen limit types, in the order they arrived; none chosen means every
 * group. A group of a type that has no chip is therefore shown only while none is chosen.
 */
export function filterFmLimitGroups(
  groups: readonly FmLimitGroup[],
  selection: FmLimitTypeSelection,
): readonly FmLimitGroup[] {
  if (selection.length === 0) return groups;

  const chosen: readonly string[] = selection;
  return groups.filter((group) => chosen.includes(group.limitType));
}
