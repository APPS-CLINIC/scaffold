import { addDays } from 'date-fns/addDays';
import { differenceInCalendarDays } from 'date-fns/differenceInCalendarDays';
import { format } from 'date-fns/format';
import { getDayOfYear } from 'date-fns/getDayOfYear';
import type {
  FacilityRow,
  FacilityUsagePeriod,
  FacilityUsagePointDto,
  FacilityUsageResponse,
} from '@/features/facilities';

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

/** Each year use goes above the limit for a few days from this day of the year, in September. */
const OVER_LIMIT_DAY_OF_YEAR = 250;
const OVER_LIMIT_DAYS = 4;

/** The first day of the period a day falls in, `YYYY-MM-DD`. */
const PERIOD_START: Record<FacilityUsagePeriod, string> = {
  day: 'yyyy-MM-dd',
  month: 'yyyy-MM-01',
  year: 'yyyy-01-01',
};

/** One day in minor units; a day's utilization is what is used plus what is above the limit. */
interface UsageDay {
  start: string;
  granted: number;
  used: number;
  available: number;
  exceeded: number;
}

/**
 * Simulated use of a facility's limit on one day. Every day depends on its date only, so a day
 * has the same amounts in any range. The limit is 5/6 of the facility's granted amount until
 * late October and the full amount after. Use stays close to three quarters of the limit, and
 * goes above it for a few days in September.
 */
function usageDay(facility: FacilityRow, date: Date, period: FacilityUsagePeriod): UsageDay {
  const grantedNow = facility.amounts.original.grantedMinor / 100;
  const day = format(date, 'yyyy-MM-dd');
  const dayNumber = differenceInCalendarDays(date, new Date(2000, 0, 1));
  const granted =
    getDayOfYear(date) < RAISE_DAY_OF_YEAR ? Math.round((grantedNow * 5) / 6) : grantedNow;
  const random = seededRandom(facility.id + ':' + day)();
  const overLimit =
    getDayOfYear(date) >= OVER_LIMIT_DAY_OF_YEAR &&
    getDayOfYear(date) < OVER_LIMIT_DAY_OF_YEAR + OVER_LIMIT_DAYS;
  const share = overLimit
    ? 1.03 + 0.04 * random
    : 0.72 + 0.04 * Math.sin(dayNumber / 9) + 0.04 * random;
  const demand = granted * share;
  const used = Math.round(Math.min(demand, granted));
  return {
    start: format(date, PERIOD_START[period]),
    granted: granted * 100,
    used: used * 100,
    available: (granted - used) * 100,
    exceeded: Math.round(Math.max(demand - granted, 0)) * 100,
  };
}

const average = (values: readonly number[]) =>
  Math.round(values.reduce((sum, value) => sum + value, 0) / values.length);

/**
 * Simulated use of a facility's limit from the day `from` to the day `to`, both included, by
 * day, month or year: a month or a year has the averages of its days in the range, and the
 * utilization covers every day of the range.
 */
export function buildFacilityUsageResponse(
  facility: FacilityRow,
  period: FacilityUsagePeriod,
  from: Date,
  to: Date,
): FacilityUsageResponse {
  const count = differenceInCalendarDays(to, from) + 1;
  const days = Array.from({ length: Math.max(count, 0) }, (_, index) =>
    usageDay(facility, addDays(from, index), period),
  );
  const groups = new Map<string, UsageDay[]>();
  for (const day of days) {
    const group = groups.get(day.start);
    if (group) group.push(day);
    else groups.set(day.start, [day]);
  }
  const utilization = days.map((day) => day.used + day.exceeded);
  const points = [...groups].map(([start, group]): FacilityUsagePointDto => ({
    start,
    grantedMinor: average(group.map((day) => day.granted)),
    usedMinor: average(group.map((day) => day.used)),
    availableMinor: average(group.map((day) => day.available)),
    exceededMinor: average(group.map((day) => day.exceeded)),
    maxUtilizationMinor: Math.max(...group.map((day) => day.used + day.exceeded)),
  }));
  return {
    currency: facility.contractCurrency,
    period,
    points,
    utilization: {
      averageMinor: days.length > 0 ? average(utilization) : 0,
      maxMinor: days.length > 0 ? Math.max(...utilization) : 0,
    },
  };
}
