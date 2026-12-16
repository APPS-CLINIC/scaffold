import { useId, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Download } from 'ing-react-icons';
import { format } from 'date-fns/format';
import { parseISO } from 'date-fns/parseISO';
import { startOfDay } from 'date-fns/startOfDay';
import { subDays } from 'date-fns/subDays';
import type { MessageKey } from '@/i18n/messages/pl';
import { Button, DatePicker, LoadingSpinner, twMerge, type ChartHandle } from '@/ui';
import { useGetFacilityUsageQuery } from '../facilities.api';
import { usageKpis } from '../facilities.formatters';
import type { FacilityCurrency, FacilityRow, FacilityUsage } from '../facilities.types';
import { FacilityChip } from '../FacilityChip';
import { LoadFailed } from '../LoadFailed';
import { FacilityUsageChart } from './FacilityUsageChart';

/** The chart opens on the last month of days, up to yesterday. */
const DEFAULT_USAGE_DAYS = 31;

/** The earliest day the chart can show is this many days back, yesterday included. */
const MAX_USAGE_DAYS = 365;

/** Only daily data is built; the other two are shown, but cannot be chosen yet. */
const USAGE_MODES = [
  { id: 'daily', labelKey: 'facilities.chart.mode.daily', available: true },
  { id: 'monthly', labelKey: 'facilities.chart.mode.monthly', available: false },
  { id: 'yearly', labelKey: 'facilities.chart.mode.yearly', available: false },
] as const satisfies readonly { id: string; labelKey: MessageKey; available: boolean }[];

/** A day as the service takes it in a query string. */
const toDay = (date: Date) => format(date, 'yyyy-MM-dd');

/** "1 425 000 PLN": whole units, every thousand grouped, as the chart's axis shows them. */
function useFormatKpi(currency: FacilityCurrency) {
  const { i18n } = useTranslation();
  return useMemo(() => {
    const format = new Intl.NumberFormat(i18n.language, {
      maximumFractionDigits: 0,
      useGrouping: 'always',
    });
    return (value: number) => format.format(value) + ' ' + currency;
  }, [i18n.language, currency]);
}

/** The average and the highest utilization over the days shown, as tiles above the chart. */
function UsageKpis({ usage, currency }: { usage: FacilityUsage; currency: FacilityCurrency }) {
  const { t } = useTranslation();
  const formatKpi = useFormatKpi(currency);
  const kpis = usageKpis(usage);
  if (!kpis) return null;
  const tiles = [
    { labelKey: 'facilities.chart.kpi.average', value: kpis.average },
    { labelKey: 'facilities.chart.kpi.max', value: kpis.max },
  ] as const;

  return (
    <dl className="m-0 mb-8 grid gap-4 sm:grid-cols-3">
      {tiles.map((tile) => (
        <div key={tile.labelKey} className="rounded bg-[var(--surface-muted)] px-6 py-5">
          <dt className="text-sm text-[var(--muted)]">{t(tile.labelKey)}</dt>
          <dd className="m-0 mt-2 text-lg font-bold tabular-nums text-[var(--text)]">
            {formatKpi(tile.value)}
          </dd>
        </div>
      ))}
    </dl>
  );
}

/** A download in the tab's top right corner: an orange arrow and an underlined name. */
function DownloadLink({
  label,
  disabled,
  onClick,
}: {
  label: string;
  disabled?: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      className="group inline-flex min-h-8 cursor-pointer items-center gap-2 rounded-sm text-sm text-[var(--text)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus)] disabled:cursor-not-allowed disabled:opacity-50"
    >
      <Download aria-hidden="true" className="h-5 w-5 shrink-0 text-[var(--navigation-accent)]" />
      <span className="underline group-hover:no-underline">{label}</span>
    </button>
  );
}

/**
 * The chart tab: the facility's limit day by day. It opens on the last month up to yesterday;
 * "Show data" draws the chosen days, at most a year back.
 */
export function FacilityUsageChartTab({ facility }: { facility: FacilityRow }) {
  const { t } = useTranslation();
  const modesLabelId = useId();
  const rangeLabelId = useId();
  const fromId = useId();
  const toId = useId();
  const chart = useRef<ChartHandle>(null);
  const [bounds] = useState(() => {
    const lastDay = subDays(startOfDay(new Date()), 1);
    return { first: subDays(lastDay, MAX_USAGE_DAYS - 1), last: lastDay };
  });
  const [range, setRange] = useState(() => ({
    from: toDay(subDays(bounds.last, DEFAULT_USAGE_DAYS - 1)),
    to: toDay(bounds.last),
  }));
  const [draft, setDraft] = useState<{ from: Date | null; to: Date | null }>(() => ({
    from: parseISO(range.from),
    to: parseISO(range.to),
  }));
  // The pickers' limits do not stop a typed date, so the chosen days are checked here too,
  // as days: a picker may return any time of the day.
  const draftFrom = draft.from ? toDay(draft.from) : null;
  const draftTo = draft.to ? toDay(draft.to) : null;
  const draftValid =
    draftFrom !== null &&
    draftTo !== null &&
    draftFrom <= draftTo &&
    draftFrom >= toDay(bounds.first) &&
    draftTo <= toDay(bounds.last);
  // `currentData` belongs to the days asked for; `data` would keep the previous days' numbers.
  const { currentData, isError, refetch } = useGetFacilityUsageQuery({
    facilityId: facility.id,
    ...range,
  });

  return (
    <>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-4">
        <h4 className="m-0 text-base font-bold text-[var(--text)]">{facility.number}</h4>
        <div className="flex flex-wrap items-center gap-6">
          <DownloadLink
            label={t('common.chart.image.open')}
            disabled={!currentData}
            onClick={() => chart.current?.openImageDialog()}
          />
        </div>
      </div>
      <div className="mb-8 flex flex-wrap items-start justify-between gap-4">
        <div role="group" aria-labelledby={modesLabelId} className="flex flex-wrap gap-3">
          <span id={modesLabelId} className="sr-only">
            {t('facilities.chart.modes')}
          </span>
          {USAGE_MODES.map((mode) => (
            <FacilityChip
              key={mode.id}
              selected={mode.id === 'daily'}
              disabled={!mode.available}
              className={twMerge('px-4 py-1.5', !mode.available && 'cursor-not-allowed opacity-50')}
            >
              {t(mode.labelKey)}
            </FacilityChip>
          ))}
        </div>
        <div className="flex flex-col items-end gap-1">
          <div
            role="group"
            aria-labelledby={rangeLabelId}
            className="flex flex-wrap items-center gap-2"
          >
            <span id={rangeLabelId} className="sr-only">
              {t('facilities.chart.range')}
            </span>
            <label htmlFor={fromId} className="sr-only">
              {t('table.filters.from')}
            </label>
            <DatePicker
              id={fromId}
              value={draft.from}
              minDate={bounds.first}
              maxDate={draft.to ?? bounds.last}
              onChange={(date) => setDraft((current) => ({ ...current, from: date }))}
              appendTo={document.body}
              className="w-48 shrink-0"
              inputClassName="w-full min-w-0"
            />
            <span aria-hidden="true" className="px-1 text-[var(--muted)]">
              -
            </span>
            <label htmlFor={toId} className="sr-only">
              {t('table.filters.to')}
            </label>
            <DatePicker
              id={toId}
              value={draft.to}
              minDate={draft.from ?? bounds.first}
              maxDate={bounds.last}
              onChange={(date) => setDraft((current) => ({ ...current, to: date }))}
              appendTo={document.body}
              className="w-48 shrink-0"
              inputClassName="w-full min-w-0"
            />
            <Button
              className="ml-2"
              label={t('facilities.chart.show')}
              style="filled"
              size="medium"
              disabled={!draftValid}
              onClick={() => {
                if (draftValid) setRange({ from: draftFrom, to: draftTo });
              }}
            />
          </div>
          {draftValid ? null : (
            <p role="alert" className="m-0 text-sm text-[var(--danger,#d70000)]">
              {t('facilities.chart.range.invalid', { days: MAX_USAGE_DAYS })}
            </p>
          )}
        </div>
      </div>
      {isError ? (
        <LoadFailed onRetry={() => void refetch()} />
      ) : currentData ? (
        <>
          <UsageKpis usage={currentData.usage} currency={currentData.currency} />
          {/* New days draw a new chart: no details card or scroll position from the old ones. */}
          <FacilityUsageChart
            ref={chart}
            key={range.from + '/' + range.to}
            number={facility.number}
            currency={currentData.currency}
            usage={currentData.usage}
          />
        </>
      ) : (
        <LoadingSpinner size="16" />
      )}
    </>
  );
}
