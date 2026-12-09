import { Suspense, lazy, useId, useMemo, useState } from 'react';
import type { SetStateAction } from 'react';
import { Navigate, useNavigate, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { format } from 'date-fns/format';
import { parseISO } from 'date-fns/parseISO';
import { startOfDay } from 'date-fns/startOfDay';
import { subDays } from 'date-fns/subDays';
import type {
  FacilityCurrency,
  FacilityDetailsResponse,
  FacilityRow,
  FacilityUsage,
} from '@/features/facilities';
import { usageKpis } from '@/features/facilities/facilities.formatters';
import {
  useGetFacilityQuery,
  useGetFacilityUsageQuery,
} from '@/features/facilities/facilities.api';
import { FacilityChip } from '@/features/facilities/FacilityChip';
import { customerFacilitiesPath, facilityPath } from '@/features/facilities/facilityPath';
import type { MessageKey } from '@/i18n/messages/pl';
import {
  Button,
  Card,
  DatePicker,
  LoadingSpinner,
  PrimeIcon,
  ScreenHeading,
  Status,
  TabMenu,
  twMerge,
  useCustomIcon,
} from '@/ui';
import { useHeadingLinkCapture } from './customers/useHeadingLinkCapture';

// Loaded with the chart tab only, so the chart library stays out of the other tabs.
const FacilityUsageChart = lazy(async () => {
  const { FacilityUsageChart } =
    await import('@/features/facilities/usageChart/FacilityUsageChart');
  return { default: FacilityUsageChart };
});

// The same module as the customer's limits load, so both share one chunk.
const CustomerFacilities = lazy(async () => {
  const { CustomerFacilities } = await import('@/features/facilities/CustomerFacilities');
  return { default: CustomerFacilities };
});

/** The facility's tabs in the design's order; the segment is the last URL segment. */
const FACILITY_TABS = [
  { segment: 'details', labelKey: 'facilities.page.tab.details' },
  { segment: 'structure', labelKey: 'facilities.page.tab.structure' },
  { segment: 'credit-accounts', labelKey: 'facilities.indicator.creditAccounts' },
  { segment: 'current-accounts', labelKey: 'facilities.page.tab.currentAccounts' },
  { segment: 'collaterals', labelKey: 'facilities.indicator.collaterals' },
  { segment: 'chart', labelKey: 'facilities.chart.title' },
  { segment: 'multi-customer', labelKey: 'facilities.page.tab.multiCustomer' },
] as const satisfies readonly { segment: string; labelKey: MessageKey }[];

type FacilityTab = (typeof FACILITY_TABS)[number];

const FACILITY_GLYPH = <PrimeIcon name="briefcase" />;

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

/** A failed request, with a way to send it again. */
function LoadFailed({ onRetry }: { onRetry: () => void }) {
  const { t } = useTranslation();
  return (
    <p role="alert" className="m-0 text-[var(--text)]">
      {t('facilities.loadFailed')}{' '}
      <button type="button" onClick={onRetry}>
        {t('customers.loading.tryAgain')}
      </button>
    </p>
  );
}

/** Label and value rows of the facility card. */
function FacilityFields({ rows }: { rows: readonly { labelKey: MessageKey; value: string }[] }) {
  const { t } = useTranslation();
  return (
    <dl className="m-0 grid min-w-0 grid-cols-[max-content_minmax(0,1fr)] gap-x-2 gap-y-1 text-sm text-[var(--text)]">
      {rows.map((row) => (
        <div key={row.labelKey} className="contents">
          <dt className="font-bold">
            {t(row.labelKey)}
            <span aria-hidden="true">:</span>
          </dt>
          <dd className="m-0 min-w-0 break-words">{row.value}</dd>
        </div>
      ))}
    </dl>
  );
}

/** The facility's number, status, level, identification data and description. */
function FacilityCard({ details }: { details: FacilityDetailsResponse }) {
  const { t } = useTranslation();
  const { data: facility, businessLevel: level, parent } = details;
  const FacilityIcon = useCustomIcon(FACILITY_GLYPH, { size: '2xl', tone: 'brand' });
  const active = facility.status === 'ACTIVE';

  return (
    <Card>
      <div className="grid min-w-0 grid-cols-1 items-start gap-4 md:grid-cols-[auto_minmax(0,1fr)] md:gap-x-10">
        <div className="flex shrink-0 justify-start md:justify-center">
          <FacilityIcon />
        </div>
        <div className="min-w-0 space-y-4">
          <div className="flex min-w-0 flex-col items-start gap-1">
            <h2 className="m-0 text-2xl font-bold text-[var(--text)]">
              {t('facilities.demo.facility', { number: facility.number })}
            </h2>
            <Status
              type={active ? 'active' : 'disabled'}
              label={t(active ? 'common.status.active' : 'common.status.archival')}
            />
          </div>
          <FacilityFields rows={[{ labelKey: 'facilities.filter.level', value: String(level) }]} />
          <div className="grid min-w-0 grid-cols-1 gap-4 lg:grid-cols-[minmax(0,max-content)_minmax(0,1fr)] lg:gap-x-12">
            <section className="min-w-0">
              <h3 className="mb-2 mt-0 text-xl font-bold text-[var(--text)]">
                {t('facilities.page.identification')}
              </h3>
              <FacilityFields
                rows={[
                  { labelKey: 'facilities.page.type', value: facility.type },
                  { labelKey: 'facilities.page.currency', value: facility.contractCurrency },
                  { labelKey: 'facilities.page.parent', value: parent?.number ?? '–' },
                ]}
              />
            </section>
            <section className="min-w-0">
              <h3 className="mb-2 mt-0 text-xl font-bold text-[var(--text)]">
                {t('facilities.page.description')}
              </h3>
              <p className="m-0 break-words text-sm text-[var(--text)]">{facility.description}</p>
            </section>
          </div>
        </div>
      </div>
    </Card>
  );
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
    <dl className="m-0 mb-6 grid gap-4 sm:grid-cols-3">
      {tiles.map((tile) => (
        <div key={tile.labelKey} className="rounded bg-[var(--surface-muted)] px-4 py-3">
          <dt className="text-sm text-[var(--muted)]">{t(tile.labelKey)}</dt>
          <dd className="m-0 mt-1 font-bold tabular-nums text-[var(--text)]">
            {formatKpi(tile.value)}
          </dd>
        </div>
      ))}
    </dl>
  );
}

/**
 * The chart tab: the facility's limit day by day. It opens on the last month up to yesterday;
 * "Show data" draws the chosen days, at most a year back.
 */
function FacilityChartTab({ facility }: { facility: FacilityRow }) {
  const { t } = useTranslation();
  const modesLabelId = useId();
  const rangeLabelId = useId();
  const fromId = useId();
  const toId = useId();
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
      <h4 className="mb-4 mt-0 text-base font-bold text-[var(--text)]">{facility.number}</h4>
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div role="group" aria-labelledby={modesLabelId} className="flex flex-wrap gap-2">
          <span id={modesLabelId} className="sr-only">
            {t('facilities.chart.modes')}
          </span>
          {USAGE_MODES.map((mode) => (
            <FacilityChip
              key={mode.id}
              selected={mode.id === 'daily'}
              disabled={!mode.available}
              className={twMerge(!mode.available && 'cursor-not-allowed opacity-50')}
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
              className="w-40 shrink-0"
              inputClassName="w-full min-w-0"
            />
            <span aria-hidden="true" className="text-[var(--muted)]">
              –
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
              className="w-40 shrink-0"
              inputClassName="w-full min-w-0"
            />
            <Button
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
          <Suspense fallback={<LoadingSpinner size="16" />}>
            {/* New days draw a new chart: no details card or scroll position from the old ones. */}
            <FacilityUsageChart
              key={range.from + '/' + range.to}
              number={facility.number}
              currency={currentData.currency}
              usage={currentData.usage}
            />
          </Suspense>
        </>
      ) : (
        <LoadingSpinner size="16" />
      )}
    </>
  );
}

/**
 * A facility on its own page, opened from a customer's facilities: its card and its tabs, the
 * tab kept in the URL, and a link back to the customer. The full structure lists the customer's
 * facilities and the chart draws the facility's daily limit; the other tabs are not built yet.
 */
export function FacilityPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const onHeadingClickCapture = useHeadingLinkCapture();
  const tabHeadingId = useId();
  const { customerId = '', facilityId = '', '*': segment = '' } = useParams();
  const { data: details, error, isLoading, refetch } = useGetFacilityQuery(facilityId);
  const activeIndex = FACILITY_TABS.findIndex((item) => item.segment === segment);
  const tab: FacilityTab | undefined = FACILITY_TABS[activeIndex];

  if (!tab) {
    return <Navigate to={facilityPath(customerId, facilityId, FACILITY_TABS[0].segment)} replace />;
  }

  return (
    <div className="w-full min-w-0 space-y-4">
      {/* The heading's link is a plain anchor; the capture keeps it inside the app. */}
      <div onClickCapture={onHeadingClickCapture}>
        <ScreenHeading
          pageName={t('facilities.page.title')}
          items={[
            {
              label: t('customers.details.pageTitle'),
              navigateTo: customerFacilitiesPath(customerId),
            },
          ]}
        />
      </div>
      {isLoading ? (
        <LoadingSpinner size="16" />
      ) : error && 'status' in error && error.status === 404 ? (
        <p className="m-0 text-[var(--text)]">{t('facilities.page.notFound')}</p>
      ) : error || !details ? (
        <LoadFailed onRetry={() => void refetch()} />
      ) : (
        <>
          <FacilityCard details={details} />
          <Card>
            {/* IWA TabMenu takes no className, so its label size is set from this container. */}
            <nav aria-label={t('facilities.page.tabs')} className="[&_*]:![font-size:0.875rem]">
              <TabMenu
                activeIndex={activeIndex}
                items={FACILITY_TABS.map((item) => ({ label: t(item.labelKey) }))}
                // The prop is typed as Dispatch<SetStateAction<number>>, so it must also accept
                // an updater function; resolve it against the index the URL selects.
                onChangeActiveIndex={(value: SetStateAction<number>) => {
                  const index = typeof value === 'function' ? value(activeIndex) : value;
                  const selected = FACILITY_TABS[index];
                  if (selected && index !== activeIndex) {
                    navigate(facilityPath(customerId, facilityId, selected.segment));
                  }
                }}
              />
            </nav>
            <section aria-labelledby={tabHeadingId} className="mt-4 min-w-0">
              {/* The design names the tab by its menu only; the heading is for assistive tech. */}
              <h3 id={tabHeadingId} className="sr-only">
                {t(tab.labelKey)}
              </h3>
              {tab.segment === 'chart' ? (
                <FacilityChartTab facility={details.data} />
              ) : tab.segment === 'structure' ? (
                <Suspense fallback={<LoadingSpinner size="16" />}>
                  <CustomerFacilities customerId={customerId} variant="structure" />
                </Suspense>
              ) : (
                <p className="mt-2 text-[var(--muted)]">{t('section.placeholder')}</p>
              )}
            </section>
          </Card>
        </>
      )}
    </div>
  );
}
