import { useId, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Download } from 'ing-react-icons';
import { format } from 'date-fns/format';
import { formatDmyDate } from '@/i18n/dateFormats';
import type { MessageKey } from '@/i18n/messages/pl';
import {
  Button,
  DatePicker,
  LoadingSpinner,
  PeriodPicker,
  ToastErrorIcon,
  useToast,
  type ChartHandle,
} from '@/ui';
import {
  useExportFacilityUsageMutation,
  useGetFacilityUsageQuery,
  type FacilityUsageRequest,
} from '../facilities.api';
import type {
  FacilityCurrency,
  FacilityRow,
  FacilityUsagePeriod,
  FacilityUtilization,
} from '../facilities.types';
import { FacilityChip } from '../FacilityChip';
import { LoadFailed } from '../LoadFailed';
import { FacilityUsageChart } from './FacilityUsageChart';
import { isUsageRangeValid, lastUsageDay, usageRangeRule } from './usageRange';
import type { UsageRangeRule } from './usageRange';

/** Days, months or years: a chip each. */
const USAGE_PERIODS = [
  { id: 'day', labelKey: 'facilities.chart.mode.daily' },
  { id: 'month', labelKey: 'facilities.chart.mode.monthly' },
  { id: 'year', labelKey: 'facilities.chart.mode.yearly' },
] as const satisfies readonly { id: FacilityUsagePeriod; labelKey: MessageKey }[];

/** A period's start as the range message shows it: "01.12.2025", "12.2025" or "2025". */
function formatPeriod(date: Date, period: FacilityUsagePeriod, language: string): string {
  if (period === 'month') return format(date, 'MM.yyyy');
  if (period === 'year') return format(date, 'yyyy');
  return formatDmyDate(date, language);
}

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
function UsageKpis({
  utilization,
  currency,
}: {
  utilization: FacilityUtilization;
  currency: FacilityCurrency;
}) {
  const { t } = useTranslation();
  const formatKpi = useFormatKpi(currency);
  const tiles = [
    { labelKey: 'facilities.chart.kpi.average', value: utilization.average },
    { labelKey: 'facilities.chart.kpi.max', value: utilization.max },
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

/** A start or an end of the range: a day picker, or a month or a year picker. */
function PeriodInput({
  period,
  id,
  value,
  minDate,
  maxDate,
  onChange,
}: {
  period: FacilityUsagePeriod;
  id: string;
  value: Date | null;
  minDate: Date;
  maxDate: Date;
  onChange: (value: Date | null) => void;
}) {
  const size = { className: 'w-48 shrink-0', inputClassName: 'w-full min-w-0' };
  return period === 'day' ? (
    <DatePicker
      id={id}
      value={value}
      minDate={minDate}
      maxDate={maxDate}
      onChange={onChange}
      appendTo={document.body}
      {...size}
    />
  ) : (
    <PeriodPicker
      id={id}
      view={period}
      value={value}
      minDate={minDate}
      maxDate={maxDate}
      onChange={onChange}
      {...size}
    />
  );
}

type UsageRange = Omit<FacilityUsageRequest, 'facilityId'>;

/** The range a period opens on, as the service takes it. */
function defaultRange(period: FacilityUsagePeriod, rule: UsageRangeRule): UsageRange {
  return { period, from: rule.toText(rule.defaultFrom), to: rule.toText(rule.defaultTo) };
}

/**
 * The chart tab: the facility's limit by day, month or year. Each opens on its default range up
 * to yesterday; "Show data" draws the chosen range within the period's limits.
 */
export function FacilityUsageChartTab({ facility }: { facility: FacilityRow }) {
  const { t, i18n } = useTranslation();
  const modesLabelId = useId();
  const rangeLabelId = useId();
  const fromId = useId();
  const toId = useId();
  const chart = useRef<ChartHandle>(null);
  const [lastDay] = useState(() => lastUsageDay());
  const [period, setPeriod] = useState<FacilityUsagePeriod>('day');
  const rule = useMemo(() => usageRangeRule(period, lastDay), [period, lastDay]);
  const [range, setRange] = useState(() => defaultRange(period, rule));
  const [draft, setDraft] = useState<{ from: Date | null; to: Date | null }>(() => ({
    from: rule.defaultFrom,
    to: rule.defaultTo,
  }));
  const draftValid = isUsageRangeValid(rule, draft.from, draft.to);
  // `currentData` belongs to the range asked for; `data` would keep the previous numbers.
  const { currentData, isError, refetch } = useGetFacilityUsageQuery({
    facilityId: facility.id,
    ...range,
  });
  const toast = useToast();
  const [exportUsage] = useExportFacilityUsageMutation();
  const exporting = useRef(false);

  // The file holds the periods and the range the chart shows, not the pickers' draft.
  const handleExport = async () => {
    // Another click while a download is on its way would start a second one.
    if (exporting.current) return;
    exporting.current = true;
    const notice = toast.show({
      persistent: true,
      icon: <LoadingSpinner size="16" />,
      message: t('customers.export.started'),
    });
    try {
      await exportUsage({
        facilityId: facility.id,
        ...range,
        locale: i18n.resolvedLanguage ?? i18n.language,
      }).unwrap();
      notice.update({ message: t('facilities.chart.export.done') });
    } catch {
      notice.update({ icon: <ToastErrorIcon />, message: t('customers.export.failed') });
    } finally {
      exporting.current = false;
    }
  };

  // A chip shows its period's default range at once; the pickers change it with "Show data".
  const choosePeriod = (next: FacilityUsagePeriod) => {
    if (next === period) return;
    const nextRule = usageRangeRule(next, lastDay);
    setPeriod(next);
    setRange(defaultRange(next, nextRule));
    setDraft({ from: nextRule.defaultFrom, to: nextRule.defaultTo });
  };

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
          <DownloadLink
            label={t('facilities.chart.export')}
            disabled={!currentData}
            onClick={() => void handleExport()}
          />
        </div>
      </div>
      <div className="mb-8 flex flex-wrap items-start justify-between gap-4">
        <div role="group" aria-labelledby={modesLabelId} className="flex flex-wrap gap-3">
          <span id={modesLabelId} className="sr-only">
            {t('facilities.chart.modes')}
          </span>
          {USAGE_PERIODS.map((mode) => (
            <FacilityChip
              key={mode.id}
              selected={mode.id === period}
              onClick={() => choosePeriod(mode.id)}
              className="px-4 py-1.5"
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
            {/* A new period gets new pickers: a day picker keeps no month and the other way. */}
            <PeriodInput
              key={period + '-from'}
              period={period}
              id={fromId}
              value={draft.from}
              minDate={rule.first}
              maxDate={draft.to ?? rule.last}
              onChange={(date) => setDraft((current) => ({ ...current, from: date }))}
            />
            <span aria-hidden="true" className="px-1 text-[var(--muted)]">
              -
            </span>
            <label htmlFor={toId} className="sr-only">
              {t('table.filters.to')}
            </label>
            <PeriodInput
              key={period + '-to'}
              period={period}
              id={toId}
              value={draft.to}
              minDate={draft.from ?? rule.first}
              maxDate={rule.last}
              onChange={(date) => setDraft((current) => ({ ...current, to: date }))}
            />
            <Button
              className="ml-2"
              label={t('facilities.chart.show')}
              style="filled"
              size="medium"
              disabled={!draftValid}
              onClick={() => {
                if (draft.from && draft.to && draftValid) {
                  setRange({
                    period,
                    from: rule.toText(draft.from),
                    to: rule.toText(draft.to),
                  });
                }
              }}
            />
          </div>
          {draftValid ? null : (
            <p role="alert" className="m-0 text-sm text-[var(--danger,#d70000)]">
              {t('facilities.chart.range.invalid', {
                first: formatPeriod(rule.first, period, i18n.language),
                last: formatPeriod(rule.last, period, i18n.language),
              })}
            </p>
          )}
        </div>
      </div>
      {isError ? (
        <LoadFailed onRetry={() => void refetch()} />
      ) : currentData ? (
        <>
          <UsageKpis utilization={currentData.utilization} currency={currentData.currency} />
          {/* A new range draws a new chart: no details card or scroll position from the old one. */}
          <FacilityUsageChart
            ref={chart}
            key={range.period + '/' + range.from + '/' + range.to}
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
