import { useMemo } from 'react';
import type { Ref } from 'react';
import { useTranslation } from 'react-i18next';
import { addMonths } from 'date-fns/addMonths';
import { differenceInCalendarDays } from 'date-fns/differenceInCalendarDays';
import { parseISO } from 'date-fns/parseISO';
import { startOfMonth } from 'date-fns/startOfMonth';
import { formatDmyDate } from '@/i18n/dateFormats';
import type { MessageKey } from '@/i18n/messages/pl';
import { Chart, type ChartHandle, type ChartSeries } from '@/ui';
import type { FacilityCurrency, FacilityUsage, FacilityUsagePeriod } from '../facilities.types';

type UsageSeriesId = Exclude<keyof FacilityUsage, 'period' | 'starts'>;

interface UsageSeries {
  id: UsageSeriesId;
  color: string;
  /** The name by day; without it the series is drawn by month and by year only. */
  dayKey?: MessageKey;
  /** The name by month or year, when a column holds averages. */
  periodKey: MessageKey;
  line?: boolean;
}

/**
 * The granted limit is the line; used, available and exceeded are stacked under it from zero.
 * A month or a year also has its highest day's utilization as a second line.
 */
const SERIES: readonly UsageSeries[] = [
  {
    id: 'granted',
    color: '#559bd1',
    dayKey: 'facilities.chart.series.granted',
    periodKey: 'facilities.chart.series.averageGranted',
  },
  {
    id: 'used',
    color: '#525199',
    dayKey: 'facilities.chart.series.used',
    periodKey: 'facilities.chart.series.averageUsed',
  },
  {
    id: 'available',
    color: '#cbcae0',
    dayKey: 'facilities.chart.series.available',
    periodKey: 'facilities.chart.series.averageAvailable',
  },
  {
    id: 'exceeded',
    color: '#e0301e',
    dayKey: 'facilities.chart.series.exceeded',
    periodKey: 'facilities.chart.series.averageExceeded',
  },
  {
    id: 'maxUtilization',
    color: '#d0d93c',
    periodKey: 'facilities.chart.series.maxUtilization',
    line: true,
  },
];

/** Of the plot, in pixels. */
const HEIGHT = 400;

/** Day bars end in round caps; the wide bars of months and years are only slightly rounded. */
const BAR_RADIUS: Record<FacilityUsagePeriod, number> = { day: 999, month: 4, year: 4 };

/**
 * Day bars stay slim pills, as wide as when two months of days fill the plot, so a month of
 * days gets wider gaps rather than wide bars with big round caps.
 */
const DAY_BAR_MAX_WIDTH = 14;

/** The first day is labelled only this many days or more before the next month starts. */
const MIN_DAYS_BEFORE_MONTH = 7;

/** The month's name, capitalized: "Październik" or "October". */
function monthName(date: Date, language: string): string {
  const month = new Intl.DateTimeFormat(language, { month: 'long' }).format(date);
  return month.charAt(0).toLocaleUpperCase(language) + month.slice(1);
}

/** A period under its column: "1 Sty" over "2024", "Sty" over "2024", or "2024". */
function columnLabel(date: Date, period: FacilityUsagePeriod, language: string): string {
  if (period === 'year') return String(date.getFullYear());
  // The first three letters of the month's name, "Sty" or "Jan", not the locale's short form.
  const month = monthName(date, language).slice(0, 3);
  const name = period === 'month' ? month : `${date.getDate()} ${month}`;
  return `${name}\n${date.getFullYear()}`;
}

/** A period above its values: "04.03.2024", "Marzec 2024" or "2024". */
function columnTitle(date: Date, period: FacilityUsagePeriod, language: string): string {
  if (period === 'day') return formatDmyDate(date, language);
  if (period === 'month') return `${monthName(date, language)} ${date.getFullYear()}`;
  return String(date.getFullYear());
}

/**
 * The days labelled under the plot: the first of every month, and the first day shown when a
 * month starts far enough after it for both labels to fit. Every month and year is labelled.
 */
function labelledColumns(
  starts: readonly Date[],
  period: FacilityUsagePeriod,
): ((index: number) => boolean) | undefined {
  if (period !== 'day') return undefined;
  const first = starts[0];
  const firstLabelled =
    first !== undefined &&
    differenceInCalendarDays(addMonths(startOfMonth(first), 1), first) >= MIN_DAYS_BEFORE_MONTH;
  return (index) => starts[index]?.getDate() === 1 || (index === 0 && firstLabelled);
}

export interface FacilityUsageChartProps {
  /** The facility's number, in the chart's accessible name. */
  number: string;
  /** Every amount is in the facility's contract currency. */
  currency: FacilityCurrency;
  usage: FacilityUsage;
  /** Opens the image dialog from the tab's own link. */
  ref?: Ref<ChartHandle>;
}

/**
 * A facility's granted limit and its use by day, month or year. A click on a column shows its
 * amounts; more than sixty columns scroll sideways.
 */
export function FacilityUsageChart({ number, currency, usage, ref }: FacilityUsageChartProps) {
  const { t, i18n } = useTranslation();
  const language = i18n.language;
  const { period } = usage;
  const label =
    period === 'month'
      ? t('facilities.chart.label.monthly', { number })
      : period === 'year'
        ? t('facilities.chart.label.yearly', { number })
        : t('facilities.chart.label', { number });
  const starts = useMemo(() => usage.starts.map((start) => parseISO(start)), [usage]);
  const categories = useMemo(
    () => starts.map((start) => columnLabel(start, period, language)),
    [starts, period, language],
  );
  const showColumnLabel = useMemo(() => labelledColumns(starts, period), [starts, period]);
  const columnTitles = useMemo(
    () => starts.map((start) => columnTitle(start, period, language)),
    [starts, period, language],
  );
  const series = useMemo<ChartSeries[]>(
    () =>
      SERIES.flatMap((item) => {
        const key = period === 'day' ? item.dayKey : item.periodKey;
        return key ? [{ ...item, key }] : [];
      }).map((item) => ({
        id: item.id,
        name: t(item.key),
        values: usage[item.id],
        color: item.color,
        line: item.line,
      })),
    [usage, period, t],
  );
  // Every thousand grouped, also below ten thousand: "2 000" on the axis, "1 000,00" in details.
  const formatValue = useMemo(() => {
    const format = new Intl.NumberFormat(language, {
      maximumFractionDigits: 0,
      useGrouping: 'always',
    });
    return (value: number) => format.format(value);
  }, [language]);
  const formatAmount = useMemo(() => {
    const format = new Intl.NumberFormat(language, {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
      useGrouping: 'always',
    });
    return (value: number) => format.format(value);
  }, [language]);

  return (
    <Chart
      ref={ref}
      kind="barLine"
      categories={categories}
      showColumnLabel={showColumnLabel}
      categoryAxisName={t('facilities.chart.period')}
      series={series}
      label={label}
      height={HEIGHT}
      formatValue={formatValue}
      unit={currency}
      barRadius={BAR_RADIUS[period]}
      barMaxWidth={period === 'day' ? DAY_BAR_MAX_WIDTH : undefined}
      columnTitles={columnTitles}
      formatAmount={formatAmount}
      exportFileName={'facility-' + number}
      imageLink={false}
    />
  );
}
