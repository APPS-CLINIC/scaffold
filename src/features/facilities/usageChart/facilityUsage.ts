import { parseIsoDate } from '@/i18n/dateFormats';
import type { ColumnChartSeries } from '@/ui/chart';

/** One day of a facility's limit, amounts in minor units of the contract currency. */
export interface FacilityUsageDay {
  /** Calendar day, `yyyy-MM-dd`. */
  date: string;
  grantedMinor: number;
  utilizedMinor: number;
}

/** In legend and callout order. */
export const USAGE_SERIES = ['granted', 'utilized', 'available', 'exceeded'] as const;
export type UsageSeriesKey = (typeof USAGE_SERIES)[number];

export const USAGE_COLORS: Record<UsageSeriesKey, string> = {
  granted: '#3d8fd6',
  utilized: '#3b3bc4',
  available: '#d5d9e0',
  exceeded: '#d0021b',
};

/** The limit is a line; usage is one stack drawn from 0 up. */
export const USAGE_SERIES_KIND: Record<UsageSeriesKey, ColumnChartSeries['kind']> = {
  granted: 'line',
  utilized: 'bar',
  available: 'bar',
  exceeded: 'bar',
};

export type UsageAmounts = Record<UsageSeriesKey, number>;

/** What a day's callout lists: the limit, all of the usage, what is left and what is over. */
export function usageAmounts(day: FacilityUsageDay): UsageAmounts {
  const granted = day.grantedMinor;
  const utilized = day.utilizedMinor;
  return {
    granted,
    utilized,
    available: Math.max(0, granted - utilized),
    exceeded: Math.max(0, utilized - granted),
  };
}

/**
 * Heights of the stack: usage up to the limit, then what is left of it, then the part over
 * the limit, which therefore starts at the limit's level.
 */
export function usageSegments(day: FacilityUsageDay): UsageAmounts {
  const amounts = usageAmounts(day);
  return {
    ...amounts,
    utilized: Math.max(0, Math.min(amounts.utilized, amounts.granted)),
  };
}

/** The chart's series in major units; `visible` decides which ones are drawn. */
export function usageChartSeries(
  days: readonly FacilityUsageDay[],
  visible: ReadonlySet<UsageSeriesKey>,
  label: (key: UsageSeriesKey) => string,
): ColumnChartSeries[] {
  const segments = days.map(usageSegments);
  return USAGE_SERIES.map((key) => ({
    id: key,
    name: label(key),
    kind: USAGE_SERIES_KIND[key],
    color: USAGE_COLORS[key],
    values: segments.map((segment) => segment[key] / 100),
    stack: USAGE_SERIES_KIND[key] === 'bar' ? 'usage' : undefined,
    visible: visible.has(key),
  }));
}

/** The unit a column stands for; each has its own axis label. */
export type UsagePeriod = 'day' | 'month' | 'year';

function monthAbbreviation(date: Date, language: string): string {
  const month = new Intl.DateTimeFormat(language, { month: 'long' }).format(date).slice(0, 3);
  return month.charAt(0).toLocaleUpperCase(language) + month.slice(1);
}

/**
 * Axis labels: a day is "01 Sty 2024", a month "Sty 2024", a year "2024". The month is the
 * first three letters of its name, not the locale's own short form ("Sept" in British English).
 */
export function formatPeriodLabel(isoDate: string, period: UsagePeriod, language: string): string {
  const date = parseIsoDate(isoDate);
  if (!date) return isoDate;
  const year = String(date.getFullYear());
  if (period === 'year') return year;
  const month = `${monthAbbreviation(date, language)} ${year}`;
  return period === 'month' ? month : `${String(date.getDate()).padStart(2, '0')} ${month}`;
}

/** "1 000,00 PLN": the amount with every thousand grouped, then the currency code. */
export function formatUsageAmount(minor: number, currency: string, language: string): string {
  const amount = new Intl.NumberFormat(language, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
    useGrouping: 'always',
  }).format(minor / 100);
  return `${amount}\u00a0${currency}`;
}

/** Value axis labels in whole units, "1 500". */
export function formatAxisAmount(value: number, language: string): string {
  return new Intl.NumberFormat(language, {
    maximumFractionDigits: 0,
    useGrouping: 'always',
  }).format(value);
}
