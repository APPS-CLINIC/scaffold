import { format } from 'date-fns/format';
import { startOfDay } from 'date-fns/startOfDay';
import { startOfMonth } from 'date-fns/startOfMonth';
import { startOfYear } from 'date-fns/startOfYear';
import { subDays } from 'date-fns/subDays';
import { subMonths } from 'date-fns/subMonths';
import { subYears } from 'date-fns/subYears';
import type { FacilityUsagePeriod } from '../facilities.types';

/** The ranges a period can show and opens on, counted from the last day with data. */
export interface UsageRangeRule {
  /** The earliest and the latest start of a period the pickers offer. */
  first: Date;
  last: Date;
  /** The starts of the first and the last period the tab opens on. */
  defaultFrom: Date;
  defaultTo: Date;
  /** A period's start as the service takes it: `YYYY-MM-DD`, `YYYY-MM` or `YYYY`. */
  toText: (date: Date) => string;
}

/** Data ends yesterday. */
export function lastUsageDay(today: Date = new Date()): Date {
  return subDays(startOfDay(today), 1);
}

/**
 * Days: at most 365 back, the last 31 at first. Months: at most 60 before yesterday's month, the
 * last 12 before it and itself at first. Years: at most 5 before yesterday's year, the last 2
 * before it and itself at first.
 */
export function usageRangeRule(period: FacilityUsagePeriod, lastDay: Date): UsageRangeRule {
  if (period === 'month') {
    const last = startOfMonth(lastDay);
    return {
      first: subMonths(last, 60),
      last,
      defaultFrom: subMonths(last, 12),
      defaultTo: last,
      toText: (date) => format(date, 'yyyy-MM'),
    };
  }
  if (period === 'year') {
    const last = startOfYear(lastDay);
    return {
      first: subYears(last, 5),
      last,
      defaultFrom: subYears(last, 2),
      defaultTo: last,
      toText: (date) => format(date, 'yyyy'),
    };
  }
  return {
    first: subDays(lastDay, 364),
    last: lastDay,
    defaultFrom: subDays(lastDay, 30),
    defaultTo: lastDay,
    toText: (date) => format(date, 'yyyy-MM-dd'),
  };
}

/**
 * Whether the pickers hold a range the rule allows. A picker's limits do not stop a typed date,
 * and it may return any time of the day, so the periods are compared as text.
 */
export function isUsageRangeValid(
  rule: UsageRangeRule,
  from: Date | null,
  to: Date | null,
): boolean {
  if (!from || !to) return false;
  const [start, end] = [rule.toText(from), rule.toText(to)];
  return start <= end && start >= rule.toText(rule.first) && end <= rule.toText(rule.last);
}
