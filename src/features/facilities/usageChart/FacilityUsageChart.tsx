import { useCallback, useId, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { formatIsoDmyDate } from '@/i18n/dateFormats';
import { ActionLink } from '@/ui';
import { ColumnChart } from '@/ui/chart';
import type { ColumnChartHandle, HiddenSeriesMode } from '@/ui/chart';
import {
  USAGE_COLORS,
  USAGE_SERIES,
  USAGE_SERIES_KIND,
  formatAxisAmount,
  formatPeriodLabel,
  formatUsageAmount,
  usageAmounts,
  usageChartSeries,
} from './facilityUsage';
import type { FacilityUsageDay, UsageSeriesKey } from './facilityUsage';

export interface FacilityUsageChartProps {
  days: readonly FacilityUsageDay[];
  /** The contract currency every amount is in. */
  currency: string;
  /** Titles the picture and names its file. */
  facilityNumber: string;
  defaultVisible?: readonly UsageSeriesKey[];
  /** Whether hiding a bar moves the bars above it down (`drop`) or leaves them (`keep`). */
  hiddenSeries?: HiddenSeriesMode;
}

function SeriesMarker({ series }: { series: UsageSeriesKey }) {
  return USAGE_SERIES_KIND[series] === 'line' ? (
    <span
      aria-hidden="true"
      className="inline-block h-0.5 w-3 shrink-0"
      style={{ backgroundColor: USAGE_COLORS[series] }}
    />
  ) : (
    <span
      aria-hidden="true"
      className="inline-block h-2.5 w-2.5 shrink-0 rounded-sm"
      style={{ backgroundColor: USAGE_COLORS[series] }}
    />
  );
}

const downloadIcon = (
  <svg
    aria-hidden="true"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    className="h-4 w-4"
  >
    <path d="M12 4v11m0 0-4-4m4 4 4-4M5 20h14" />
  </svg>
);

function fileSafe(value: string): string {
  return value.replace(/[^\w.-]+/g, '-');
}

/** A facility's daily limit and usage: series chosen by the legend, details on a click. */
export function FacilityUsageChart({
  days,
  currency,
  facilityNumber,
  defaultVisible = USAGE_SERIES,
  hiddenSeries = 'keep',
}: FacilityUsageChartProps) {
  const { t, i18n } = useTranslation();
  const language = i18n.language;
  const headingId = useId();
  const calloutId = useId();
  const chart = useRef<ColumnChartHandle>(null);
  const [visible, setVisible] = useState<ReadonlySet<UsageSeriesKey>>(
    () => new Set(defaultVisible),
  );
  const [selected, setSelected] = useState<{ days: typeof days; index: number } | null>(null);
  // A selection belongs to the days it was made on; new days start without one.
  const selectedIndex = selected?.days === days ? selected.index : null;

  const label = useCallback(
    (series: UsageSeriesKey) => t(`facilities.usageChart.series.${series}`),
    [t],
  );
  const categories = useMemo(
    () => days.map((day) => formatPeriodLabel(day.date, 'day', language)),
    [days, language],
  );
  const series = useMemo(() => usageChartSeries(days, visible, label), [days, visible, label]);
  const formatValue = useCallback((value: number) => formatAxisAmount(value, language), [language]);
  const shown = USAGE_SERIES.filter((series) => visible.has(series));

  const toggle = (series: UsageSeriesKey) =>
    setVisible((current) => {
      const next = new Set(current);
      if (!next.delete(series)) next.add(series);
      return next;
    });

  const select = useCallback(
    (index: number | null) => setSelected(index == null ? null : { days, index }),
    [days],
  );

  const first = days[0];
  const last = days.at(-1);
  const download = () => {
    if (!first || !last) return;
    const period = `${formatIsoDmyDate(first.date, language)} – ${formatIsoDmyDate(last.date, language)}`;
    const picture = chart.current?.toPng({
      title: t('facilities.usageChart.pictureTitle', { number: facilityNumber }),
      subtitle: `${period} · ${currency}`,
    });
    if (!picture) return;
    const anchor = document.createElement('a');
    anchor.href = picture;
    anchor.download = `facility-${fileSafe(facilityNumber)}-${first.date}-${last.date}.png`;
    anchor.click();
  };

  const renderSelection = (index: number) => {
    const day = days[index];
    if (!day || shown.length === 0) return null;
    const amounts = usageAmounts(day);
    return (
      <div role="dialog" aria-labelledby={calloutId} className="w-max max-w-[80vw] p-3 text-sm">
        <div className="mb-2 flex items-center justify-between gap-4">
          <span id={calloutId} className="text-xs text-[var(--muted)]">
            {formatIsoDmyDate(day.date, language)}
          </span>
          <button
            type="button"
            aria-label={t('facilities.usageChart.close')}
            onClick={() => select(null)}
            className="-m-1 rounded p-1 text-[var(--muted)] hover:text-[var(--text)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--focus)]"
          >
            <svg aria-hidden="true" viewBox="0 0 24 24" className="h-4 w-4" stroke="currentColor">
              <path d="M6 6l12 12M18 6 6 18" strokeWidth="2" strokeLinecap="round" />
            </svg>
          </button>
        </div>
        <dl aria-live="polite" className="m-0 grid grid-cols-[1fr_auto] gap-x-4 gap-y-1">
          {shown.map((series) => (
            <div key={series} className="contents">
              <dt className="flex items-center gap-2 whitespace-nowrap text-[var(--muted)]">
                <SeriesMarker series={series} />
                {label(series)}
              </dt>
              <dd className="m-0 whitespace-nowrap text-right tabular-nums text-[var(--text)]">
                {formatUsageAmount(amounts[series], currency, language)}
              </dd>
            </div>
          ))}
        </dl>
      </div>
    );
  };

  return (
    <section aria-labelledby={headingId} className="min-w-0">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
        <h2 id={headingId} className="m-0 text-base font-bold text-[var(--text)]">
          {facilityNumber}
        </h2>
        <ActionLink
          icon={downloadIcon}
          label={t('facilities.usageChart.downloadPng')}
          onClick={download}
          disabled={days.length === 0}
        />
      </div>
      <fieldset className="m-0 mb-2 min-w-0 border-0 p-0">
        <legend className="mb-2 p-0 text-sm font-bold text-[var(--text)]">
          {t('facilities.usageChart.show')}
        </legend>
        <div className="flex flex-wrap gap-x-6 gap-y-2">
          {USAGE_SERIES.map((series) => (
            <label
              key={series}
              className="inline-flex cursor-pointer items-center gap-2 text-sm text-[var(--text)]"
            >
              <input
                type="checkbox"
                checked={visible.has(series)}
                onChange={() => toggle(series)}
                className="h-4 w-4 cursor-pointer accent-[var(--accent)]"
              />
              <SeriesMarker series={series} />
              {label(series)}
            </label>
          ))}
        </div>
      </fieldset>
      {days.length === 0 ? (
        <p className="text-sm text-[var(--muted)]">{t('common.empty')}</p>
      ) : (
        <ColumnChart
          ref={chart}
          categories={categories}
          series={series}
          hiddenSeries={hiddenSeries}
          valueAxisName={currency}
          formatValue={formatValue}
          selectedIndex={selectedIndex}
          onSelectedIndexChange={select}
          renderSelection={renderSelection}
          label={t('facilities.usageChart.label', { number: facilityNumber })}
          description={t('facilities.usageChart.keyboardHint')}
        />
      )}
    </section>
  );
}
