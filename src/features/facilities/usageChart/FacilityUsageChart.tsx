import { useMemo } from 'react';
import type { Ref } from 'react';
import { useTranslation } from 'react-i18next';
import { differenceInCalendarDays } from 'date-fns/differenceInCalendarDays';
import { startOfMonth } from 'date-fns/startOfMonth';
import { addMonths } from 'date-fns/addMonths';
import { formatDmyDate } from '@/i18n/dateFormats';
import { Chart, type ChartHandle, type ChartSeries } from '@/ui';
import type { FacilityCurrency, FacilityUsage } from '../facilities.types';

/** The granted limit is the line; used, available and exceeded are stacked under it from zero. */
const SERIES = [
  { id: 'granted', labelKey: 'facilities.chart.series.granted', color: '#3d8fd6' },
  { id: 'used', labelKey: 'facilities.chart.series.used', color: '#2d2e87' },
  { id: 'available', labelKey: 'facilities.chart.series.available', color: '#c9cae6' },
  { id: 'exceeded', labelKey: 'facilities.chart.series.exceeded', color: '#e0301e' },
] as const;

/** Of the plot, in pixels. */
const HEIGHT = 400;

/** Day bars end in round caps. */
const DAY_BAR_RADIUS = 999;

/** The first day is labelled only this many days or more before the next month starts. */
const MIN_DAYS_BEFORE_MONTH = 7;

/** The first three letters of the month's name, "Sty" or "Jan", not the locale's short form. */
function monthAbbreviation(date: Date, language: string): string {
  const month = new Intl.DateTimeFormat(language, { month: 'long' }).format(date).slice(0, 3);
  return month.charAt(0).toLocaleUpperCase(language) + month.slice(1);
}

/** A day under its column: "1 Sty" over "2024". */
function dayLabel(date: Date, language: string): string {
  return `${date.getDate()} ${monthAbbreviation(date, language)}\n${date.getFullYear()}`;
}

/**
 * The days labelled under the plot: the first of every month, and the first day shown when a
 * month starts far enough after it for both labels to fit.
 */
function labelledDays(days: readonly Date[]): (index: number) => boolean {
  const first = days[0];
  const firstLabelled =
    first !== undefined &&
    differenceInCalendarDays(addMonths(startOfMonth(first), 1), first) >= MIN_DAYS_BEFORE_MONTH;
  return (index) => days[index]?.getDate() === 1 || (index === 0 && firstLabelled);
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
 * A facility's granted limit and its use, day by day. A click on a day shows its amounts;
 * more than sixty days scroll sideways.
 */
export function FacilityUsageChart({ number, currency, usage, ref }: FacilityUsageChartProps) {
  const { t, i18n } = useTranslation();
  const language = i18n.language;
  const categories = useMemo(
    () => usage.days.map((day) => dayLabel(day, language)),
    [usage, language],
  );
  const showColumnLabel = useMemo(() => labelledDays(usage.days), [usage]);
  const columnTitles = useMemo(
    () => usage.days.map((day) => formatDmyDate(day, language)),
    [usage, language],
  );
  const series = useMemo<ChartSeries[]>(
    () =>
      SERIES.map((item) => ({
        id: item.id,
        name: t(item.labelKey),
        values: usage[item.id],
        color: item.color,
      })),
    [usage, t],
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
      label={t('facilities.chart.label', { number })}
      height={HEIGHT}
      formatValue={formatValue}
      unit={currency}
      barRadius={DAY_BAR_RADIUS}
      columnTitles={columnTitles}
      formatAmount={formatAmount}
      exportFileName={'facility-' + number}
      imageLink={false}
    />
  );
}
