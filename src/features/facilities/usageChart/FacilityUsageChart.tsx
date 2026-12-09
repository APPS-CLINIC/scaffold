import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { formatDmyDate } from '@/i18n/dateFormats';
import { EChartsChart } from '@/ui/chart';
import type { ChartSeries } from '@/ui/chart';
import type { FacilityCurrency, FacilityUsage } from '../facilities.types';

/** The granted limit is the line; used, available and exceeded are stacked under it from zero. */
const SERIES = [
  { id: 'granted', labelKey: 'facilities.chart.series.granted', color: '#3d8fd6' },
  { id: 'used', labelKey: 'facilities.chart.series.used', color: '#3b3bc4' },
  { id: 'available', labelKey: 'facilities.chart.series.available', color: '#aab4c3' },
  { id: 'exceeded', labelKey: 'facilities.chart.series.exceeded', color: '#d0021b' },
] as const;

/** Of the plot, in pixels. */
const HEIGHT = 400;

/** The first three letters of the month's name, "Sty" or "Jan", not the locale's short form. */
function monthAbbreviation(date: Date, language: string): string {
  const month = new Intl.DateTimeFormat(language, { month: 'long' }).format(date).slice(0, 3);
  return month.charAt(0).toLocaleUpperCase(language) + month.slice(1);
}

/** A day under its column: "01 Sty" over "2024". */
function dayLabel(date: Date, language: string): string {
  const day = String(date.getDate()).padStart(2, '0');
  return `${day} ${monthAbbreviation(date, language)}\n${date.getFullYear()}`;
}

export interface FacilityUsageChartProps {
  /** The facility's number, in the chart's accessible name. */
  number: string;
  /** Every amount is in the facility's contract currency. */
  currency: FacilityCurrency;
  usage: FacilityUsage;
}

/**
 * A facility's granted limit and its use, day by day. A click on a day shows its amounts;
 * more than sixty days scroll sideways.
 */
export function FacilityUsageChart({ number, currency, usage }: FacilityUsageChartProps) {
  const { t, i18n } = useTranslation();
  const language = i18n.language;
  const categories = useMemo(
    () => usage.days.map((day) => dayLabel(day, language)),
    [usage, language],
  );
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
    <EChartsChart
      kind="barLine"
      categories={categories}
      series={series}
      label={t('facilities.chart.label', { number })}
      height={HEIGHT}
      formatValue={formatValue}
      unit={currency}
      columnTitles={columnTitles}
      formatAmount={formatAmount}
      exportFileName={'facility-' + number}
    />
  );
}
