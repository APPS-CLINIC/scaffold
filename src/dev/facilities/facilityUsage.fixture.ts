import { addDays } from 'date-fns/addDays';
import { differenceInCalendarDays } from 'date-fns/differenceInCalendarDays';
import { format } from 'date-fns/format';
import { getDayOfYear } from 'date-fns/getDayOfYear';
import type { FacilityRow, FacilityUsageResponse } from '@/features/facilities';

/** The same numbers for the same facility on every call. */
function seededRandom(seed: string): () => number {
  let state = [...seed].reduce((hash, char) => (hash * 31 + char.charCodeAt(0)) % 2_147_483_648, 7);
  return () => {
    state = (state * 1_103_515_245 + 12_345) % 2_147_483_648;
    return state / 2_147_483_648;
  };
}

/** Each year the limit is raised to the facility's granted amount from this day of the year on. */
const RAISE_DAY_OF_YEAR = 300;

/**
 * Simulated daily use of a facility's limit from `from` to `to`, both included. Every day
 * depends on its date only, so a day has the same amounts in any range. The limit is 5/6 of
 * the facility's granted amount until late October and the full amount after; use sometimes
 * goes above it.
 */
export function buildFacilityUsageResponse(
  facility: FacilityRow,
  from: Date,
  to: Date,
): FacilityUsageResponse {
  const grantedNow = facility.amounts.original.grantedMinor / 100;
  const count = differenceInCalendarDays(to, from) + 1;
  const days = Array.from({ length: count }, (_, index) => {
    const date = addDays(from, index);
    const day = format(date, 'yyyy-MM-dd');
    const dayNumber = differenceInCalendarDays(date, new Date(2000, 0, 1));
    const granted =
      getDayOfYear(date) < RAISE_DAY_OF_YEAR ? Math.round((grantedNow * 5) / 6) : grantedNow;
    const random = seededRandom(facility.id + ':' + day)();
    const demand = granted * (0.6 + 0.3 * Math.sin(dayNumber / 4) + 0.25 * random);
    const used = Math.round(Math.min(demand, granted));
    return {
      date: day,
      grantedMinor: granted * 100,
      usedMinor: used * 100,
      availableMinor: (granted - used) * 100,
      exceededMinor: Math.round(Math.max(demand - granted, 0)) * 100,
    };
  });
  return { currency: facility.contractCurrency, days };
}
