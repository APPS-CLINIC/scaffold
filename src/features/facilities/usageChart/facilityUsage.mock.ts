import { addDays } from 'date-fns/addDays';
import { differenceInCalendarDays } from 'date-fns/differenceInCalendarDays';
import { formatIsoDate, parseIsoDate } from '@/i18n/dateFormats';
import type { FacilityUsageDay } from './facilityUsage';

const LIMIT_MINOR = 150_000_000;
const RAISED_LIMIT_MINOR = 200_000_000;

/**
 * Static days for the chart until the service exists, the same on every call: usage moving
 * around 80% of the limit, the limit raised on the 46th day, a day with no usage every 30
 * days, five days over the limit from the 20th and one day exactly at it (the 60th).
 */
export function mockFacilityUsage(from: string, to: string): FacilityUsageDay[] {
  const start = parseIsoDate(from);
  const end = parseIsoDate(to);
  if (!start || !end) return [];
  const count = differenceInCalendarDays(end, start) + 1;
  return Array.from({ length: Math.max(0, count) }, (_, index) => {
    const grantedMinor = index < 45 ? LIMIT_MINOR : RAISED_LIMIT_MINOR;
    const wave = Math.sin(index / 6) * 0.08 + Math.sin(index / 23) * 0.05;
    let utilizedMinor = Math.round(grantedMinor * (0.78 + wave));
    if (index % 30 === 17) utilizedMinor = 0;
    if (index >= 19 && index < 24) utilizedMinor = Math.round(grantedMinor * (1.04 + index / 1000));
    if (index === 59) utilizedMinor = grantedMinor;
    return { date: formatIsoDate(addDays(start, index)), grantedMinor, utilizedMinor };
  });
}
