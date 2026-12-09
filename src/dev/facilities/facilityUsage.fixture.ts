import { addDays } from 'date-fns/addDays';
import { differenceInCalendarDays } from 'date-fns/differenceInCalendarDays';
import { format } from 'date-fns/format';
import type { FacilityRow, FacilityUsageResponse } from '@/features/facilities';

/** The same numbers for the same facility on every call. */
function seededRandom(seed: string): () => number {
  let state = [...seed].reduce((hash, char) => (hash * 31 + char.charCodeAt(0)) % 2_147_483_648, 7);
  return () => {
    state = (state * 1_103_515_245 + 12_345) % 2_147_483_648;
    return state / 2_147_483_648;
  };
}

/**
 * Simulated daily use of a facility's limit from `from` to `to`, both included. The limit
 * reaches the facility's granted amount in the last third of the range; use sometimes goes
 * above it.
 */
export function buildFacilityUsageResponse(
  facility: FacilityRow,
  from: Date,
  to: Date,
): FacilityUsageResponse {
  const random = seededRandom(facility.id);
  const grantedNow = facility.amounts.original.grantedMinor / 100;
  const count = differenceInCalendarDays(to, from) + 1;
  const days = Array.from({ length: count }, (_, index) => {
    const granted = index < (count * 2) / 3 ? Math.round((grantedNow * 5) / 6) : grantedNow;
    const demand = granted * (0.6 + 0.3 * Math.sin(index / 4) + 0.25 * random());
    const used = Math.round(Math.min(demand, granted));
    return {
      date: format(addDays(from, index), 'yyyy-MM-dd'),
      grantedMinor: granted * 100,
      usedMinor: used * 100,
      availableMinor: (granted - used) * 100,
      exceededMinor: Math.round(Math.max(demand - granted, 0)) * 100,
    };
  });
  return { currency: facility.contractCurrency, days };
}
