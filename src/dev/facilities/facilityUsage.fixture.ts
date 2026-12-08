import { subDays } from 'date-fns/subDays';
import type { FacilityRow, FacilityUsage } from '@/features/facilities';

/** The daily range the chart shows: a year, ending yesterday. */
export const FACILITY_USAGE_DAYS = 365;

/** The same numbers for the same facility on every call. */
function seededRandom(seed: string): () => number {
  let state = [...seed].reduce((hash, char) => (hash * 31 + char.charCodeAt(0)) % 2_147_483_648, 7);
  return () => {
    state = (state * 1_103_515_245 + 12_345) % 2_147_483_648;
    return state / 2_147_483_648;
  };
}

/**
 * Simulated daily use of a facility's limit, ending on `lastDay`. The limit reaches the
 * facility's granted amount in the last third of the range; use sometimes goes above it.
 */
export function buildFacilityUsage(
  facility: FacilityRow,
  lastDay: Date,
  count = FACILITY_USAGE_DAYS,
): FacilityUsage {
  const random = seededRandom(facility.id);
  const grantedNow = facility.amounts.original.grantedMinor / 100;
  const days = Array.from({ length: count }, (_, index) => subDays(lastDay, count - 1 - index));
  const usage = {
    days,
    granted: [] as number[],
    used: [] as number[],
    available: [] as number[],
    exceeded: [] as number[],
  };
  days.forEach((_, index) => {
    const granted = index < (count * 2) / 3 ? Math.round((grantedNow * 5) / 6) : grantedNow;
    const demand = granted * (0.6 + 0.3 * Math.sin(index / 4) + 0.25 * random());
    const used = Math.round(Math.min(demand, granted));
    usage.granted.push(granted);
    usage.used.push(used);
    usage.available.push(granted - used);
    usage.exceeded.push(Math.round(Math.max(demand - granted, 0)));
  });
  return usage;
}
