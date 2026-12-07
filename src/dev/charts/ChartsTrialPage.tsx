import { memo, useCallback, useId, useMemo, useState } from 'react';
import type { SetStateAction } from 'react';
import { useTranslation } from 'react-i18next';
import { startOfDay } from 'date-fns/startOfDay';
import { subDays } from 'date-fns/subDays';
import { formatDmyDate } from '@/i18n/dateFormats';
import {
  Button,
  Card,
  CustomizableDialog,
  DIALOG_CONTENT_CLASS_NAME,
  DIALOG_FOOTER_CLASS_NAME,
  DialogHeading,
  RadioGroup,
  Select,
  cx,
  resolveVisibility,
} from '@/ui';
import { EChartsChart, PrimeChart } from '@/ui/chart';
import type { ChartFilterAction, ChartKind, ChartSeries } from '@/ui/chart';
import { TRIAL_SERIES, buildTrialData } from './chartsTrial.data';

const KINDS = ['bar', 'stackedBar', 'line', 'barLine'] as const satisfies readonly ChartKind[];
const SIZES = {
  small: { height: 220, columns: 'md:grid-cols-2 xl:grid-cols-3' },
  medium: { height: 300, columns: 'lg:grid-cols-2' },
  large: { height: 400, columns: '' },
} as const;
type TileSize = keyof typeof SIZES;
const DAY_COUNTS = [7, 31, 90, 365] as const;
const SERIES_COUNTS = [1, 2, 3, 4] as const;
const CHART_COUNTS = [1, 4, 12] as const;
const LIBRARIES = [
  { id: 'echarts', name: 'Apache ECharts', Chart: EChartsChart },
  { id: 'prime', name: 'PrimeReact Chart (Chart.js)', Chart: PrimeChart },
] as const;
type Library = (typeof LIBRARIES)[number];
type LibraryChoice = Library['id'] | 'both';
/** The contract currency of the sample facility. */
const CURRENCY = 'PLN';

interface TileFilter {
  /** The last days shown; null shows every day. */
  days: number | null;
}

const NO_FILTER: TileFilter = { days: null };

interface Editing {
  key: string;
  title: string;
  /** Unset until the first change; the dialog then shows the chart's applied filter. */
  draft?: TileFilter;
}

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

/** The series a chart of this kind draws: with bars and a line, the line is the granted limit. */
function seriesFor(kind: ChartKind, count: number) {
  if (kind !== 'barLine') return TRIAL_SERIES.slice(0, count);
  const granted = TRIAL_SERIES[TRIAL_SERIES.length - 1]!;
  return [...TRIAL_SERIES.slice(0, count - 1), granted];
}

interface ControlProps {
  label: string;
  value: string;
  options: { value: string; label: string }[];
  onChange: (value: string) => void;
}

function Control({ label, value, options, onChange }: ControlProps) {
  const id = useId();
  return (
    <div className="flex min-w-40 flex-col gap-1">
      <label id={id + '-label'} htmlFor={id} className="text-sm text-[var(--muted)]">
        {label}
      </label>
      <Select
        inputId={id}
        aria-labelledby={id + '-label'}
        options={options}
        value={value}
        onChange={(event: { value: unknown }) => onChange(String(event.value))}
        sortOptions={false}
        className="w-full"
      />
    </div>
  );
}

interface TileProps {
  library: Library;
  index: number;
  kind: ChartKind;
  height: number;
  categories: readonly string[];
  columnTitles: readonly string[];
  series: readonly ChartSeries[];
  filter: TileFilter | undefined;
  formatValue: (value: number) => string;
  formatAmount: (value: number) => string;
  onOpenFilter: (key: string, title: string) => void;
}

const Tile = memo(function Tile({
  library,
  index,
  kind,
  height,
  categories,
  columnTitles,
  series,
  filter,
  formatValue,
  formatAmount,
  onOpenFilter,
}: TileProps) {
  const { t } = useTranslation();
  const key = library.id + '-' + index;
  const title = t('charts.trial.tile', { number: index + 1 });
  // New arrays only when the data or the filter change, so the chart redraws only then.
  const shown = useMemo(() => {
    const start = filter?.days ? Math.max(categories.length - filter.days, 0) : 0;
    return {
      categories: categories.slice(start),
      columnTitles: columnTitles.slice(start),
      series: series.map((item) => ({ ...item, values: item.values.slice(start) })),
    };
  }, [categories, columnTitles, series, filter]);
  const action = useMemo<ChartFilterAction>(
    () => ({ label: t('charts.trial.filters'), onOpen: () => onOpenFilter(key, title) }),
    [t, onOpenFilter, key, title],
  );
  const summary = filter?.days ? t('charts.trial.range.last', { count: filter.days }) : null;
  const Chart = library.Chart;

  return (
    <Card>
      <div className="mb-2 flex flex-wrap items-baseline justify-between gap-2">
        <h3 className="m-0 text-base">{title}</h3>
        {summary ? <span className="text-xs text-[var(--muted)]">{summary}</span> : null}
      </div>
      <Chart
        kind={kind}
        categories={shown.categories}
        series={shown.series}
        label={title + ', ' + library.name}
        height={height}
        formatValue={formatValue}
        unit={CURRENCY}
        columnTitles={shown.columnTitles}
        formatAmount={formatAmount}
        filter={action}
      />
    </Card>
  );
});

/** The same charts and data drawn by two libraries, with the settings a dashboard changes. */
export function ChartsTrialPage() {
  const { t, i18n } = useTranslation();
  const [kind, setKind] = useState<ChartKind>('stackedBar');
  const [size, setSize] = useState<TileSize>('medium');
  const [dayCount, setDayCount] = useState<number>(31);
  const [seriesCount, setSeriesCount] = useState<number>(3);
  const [chartCount, setChartCount] = useState<number>(4);
  const [library, setLibrary] = useState<LibraryChoice>('both');
  const [filters, setFilters] = useState<Record<string, TileFilter>>({});
  const [editing, setEditing] = useState<Editing | null>(null);
  const [lastDay] = useState(() => subDays(startOfDay(new Date()), 1));

  const data = useMemo(() => buildTrialData(lastDay, dayCount), [lastDay, dayCount]);
  const categories = useMemo(
    () => data.days.map((day) => dayLabel(day, i18n.language)),
    [data, i18n.language],
  );
  const columnTitles = useMemo(
    () => data.days.map((day) => formatDmyDate(day, i18n.language)),
    [data, i18n.language],
  );
  const trialSeries = useMemo(() => seriesFor(kind, seriesCount), [kind, seriesCount]);
  const series = useMemo<ChartSeries[]>(
    () =>
      trialSeries.map((item) => ({
        id: item.id,
        name: t(item.labelKey),
        values: data.values[item.id],
        color: item.color,
      })),
    [trialSeries, data, t],
  );
  // Every thousand grouped, also below ten thousand: "2 000" on the axis, "1 000,00" in details.
  const formatValue = useMemo(() => {
    const format = new Intl.NumberFormat(i18n.language, {
      maximumFractionDigits: 0,
      useGrouping: 'always',
    });
    return (value: number) => format.format(value);
  }, [i18n.language]);
  const formatAmount = useMemo(() => {
    const format = new Intl.NumberFormat(i18n.language, {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
      useGrouping: 'always',
    });
    return (value: number) => format.format(value);
  }, [i18n.language]);
  // Stable, so opening a chart's filters does not redraw the other charts.
  const openFilter = useCallback((key: string, title: string) => setEditing({ key, title }), []);
  const draft = editing ? (editing.draft ?? filters[editing.key] ?? NO_FILTER) : NO_FILTER;

  const apply = () => {
    if (!editing) return;
    const { key } = editing;
    setFilters((current) => {
      const next = { ...current };
      if (draft.days === null) delete next[key];
      else next[key] = draft;
      return next;
    });
    setEditing(null);
  };
  const editDraft = (change: Partial<TileFilter>) =>
    setEditing((current) => current && { ...current, draft: { ...draft, ...change } });

  const count = (value: number) => ({ value: String(value), label: String(value) });

  return (
    <div className="min-w-0">
      <h1 className="mb-1 mt-0 text-2xl text-[var(--navigation-accent)]">
        {t('charts.trial.title')}
      </h1>
      <p className="mb-5 mt-0 text-sm text-[var(--muted)]">{t('charts.trial.description')}</p>
      <div className="mb-6 flex flex-wrap gap-4">
        <Control
          label={t('charts.trial.kind')}
          value={kind}
          options={KINDS.map((value) => ({ value, label: t(`charts.trial.kind.${value}`) }))}
          onChange={(value) => setKind(KINDS.find((item) => item === value) ?? kind)}
        />
        <Control
          label={t('charts.trial.size')}
          value={size}
          options={(Object.keys(SIZES) as TileSize[]).map((value) => ({
            value,
            label: t(`charts.trial.size.${value}`),
          }))}
          onChange={(value) => setSize(value in SIZES ? (value as TileSize) : size)}
        />
        <Control
          label={t('charts.trial.days')}
          value={String(dayCount)}
          options={DAY_COUNTS.map(count)}
          onChange={(value) => setDayCount(Number(value))}
        />
        <Control
          label={t('charts.trial.series')}
          value={String(seriesCount)}
          options={SERIES_COUNTS.map(count)}
          onChange={(value) => setSeriesCount(Number(value))}
        />
        <Control
          label={t('charts.trial.charts')}
          value={String(chartCount)}
          options={CHART_COUNTS.map(count)}
          onChange={(value) => setChartCount(Number(value))}
        />
        <Control
          label={t('charts.trial.library')}
          value={library}
          options={[
            { value: 'both', label: t('charts.trial.library.both') },
            ...LIBRARIES.map((item) => ({ value: item.id, label: item.name })),
          ]}
          onChange={(value) =>
            setLibrary(value === 'echarts' || value === 'prime' ? value : 'both')
          }
        />
      </div>
      {LIBRARIES.filter((item) => library === 'both' || item.id === library).map((item) => (
        <section key={item.id} aria-label={item.name} className="mb-8">
          <h2 className="mb-3 mt-0 text-lg">{item.name}</h2>
          <div className={cx('grid grid-cols-1 gap-4', SIZES[size].columns)}>
            {Array.from({ length: chartCount }, (_, index) => (
              <Tile
                key={index}
                library={item}
                index={index}
                kind={kind}
                height={SIZES[size].height}
                categories={categories}
                columnTitles={columnTitles}
                series={series}
                filter={filters[item.id + '-' + index]}
                formatValue={formatValue}
                formatAmount={formatAmount}
                onOpenFilter={openFilter}
              />
            ))}
          </div>
        </section>
      ))}
      {editing ? (
        <CustomizableDialog
          visibility
          onSetVisibility={(next: SetStateAction<boolean>) => {
            if (!resolveVisibility(next, true)) setEditing(null);
          }}
          className="!w-[480px] !max-w-[calc(100vw-2rem)]"
          contentClassName={DIALOG_CONTENT_CLASS_NAME}
        >
          <DialogHeading text={t('charts.trial.filtersOf', { chart: editing.title })} divided />
          <div className="flex flex-col gap-4 px-6 py-4">
            <fieldset className="m-0 border-0 p-0">
              <legend className="mb-2 p-0 text-sm text-[var(--muted)]">
                {t('charts.trial.range')}
              </legend>
              <RadioGroup
                options={[
                  {
                    key: 'all',
                    text: t('charts.trial.range.all', { count: dayCount }),
                    value: 'all',
                  },
                  ...DAY_COUNTS.filter((days) => days < dayCount).map((days) => ({
                    key: String(days),
                    text: t('charts.trial.range.last', { count: days }),
                    value: String(days),
                  })),
                ]}
                selectedOption={draft.days && draft.days < dayCount ? String(draft.days) : 'all'}
                onChange={(value) => editDraft({ days: value === 'all' ? null : Number(value) })}
              />
            </fieldset>
          </div>
          <div className={DIALOG_FOOTER_CLASS_NAME + ' justify-end gap-2'}>
            <Button
              label={t('charts.trial.cancel')}
              style="outline"
              size="medium"
              onClick={() => setEditing(null)}
            />
            <Button label={t('charts.trial.apply')} style="filled" size="medium" onClick={apply} />
          </div>
        </CustomizableDialog>
      ) : null}
    </div>
  );
}
