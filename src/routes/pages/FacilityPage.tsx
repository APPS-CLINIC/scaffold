import { Suspense, lazy, useId, useState } from 'react';
import type { SetStateAction } from 'react';
import { Navigate, useNavigate, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { format } from 'date-fns/format';
import { startOfDay } from 'date-fns/startOfDay';
import { subDays } from 'date-fns/subDays';
import type { FacilityDetailsResponse, FacilityRow } from '@/features/facilities';
import {
  useGetFacilityQuery,
  useGetFacilityUsageQuery,
} from '@/features/facilities/facilities.api';
import { facilityPath } from '@/features/facilities/facilityPath';
import type { MessageKey } from '@/i18n/messages/pl';
import {
  Card,
  LoadingSpinner,
  PrimeIcon,
  ScreenHeading,
  Status,
  TabMenu,
  useCustomIcon,
} from '@/ui';

// Loaded with the chart tab only, so the chart library stays out of the other tabs.
const FacilityUsageChart = lazy(async () => {
  const { FacilityUsageChart } =
    await import('@/features/facilities/usageChart/FacilityUsageChart');
  return { default: FacilityUsageChart };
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

/** The chart shows a year of days, up to yesterday. */
const USAGE_DAYS = 365;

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

/** The chart tab: the facility's limit day by day over the year up to yesterday. */
function FacilityChartTab({ facility }: { facility: FacilityRow }) {
  const [range] = useState(() => {
    const lastDay = subDays(startOfDay(new Date()), 1);
    return { from: toDay(subDays(lastDay, USAGE_DAYS - 1)), to: toDay(lastDay) };
  });
  const { data, isError, refetch } = useGetFacilityUsageQuery({
    facilityId: facility.id,
    ...range,
  });

  return (
    <>
      <h4 className="mb-4 mt-0 text-base font-bold text-[var(--text)]">{facility.number}</h4>
      {isError ? (
        <LoadFailed onRetry={() => void refetch()} />
      ) : (
        <Suspense fallback={<LoadingSpinner size="16" />}>
          {data ? (
            <FacilityUsageChart
              number={facility.number}
              currency={data.currency}
              usage={data.usage}
            />
          ) : (
            <LoadingSpinner size="16" />
          )}
        </Suspense>
      )}
    </>
  );
}

/**
 * A facility on its own page, opened from the customer's facilities: its card and its tabs, the
 * tab kept in the URL. The chart tab draws the facility's daily limit; the others are not built yet.
 */
export function FacilityPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const tabHeadingId = useId();
  const { facilityId = '', '*': segment = '' } = useParams();
  const { data: details, error, isLoading, refetch } = useGetFacilityQuery(facilityId);
  const activeIndex = FACILITY_TABS.findIndex((item) => item.segment === segment);
  const tab: FacilityTab | undefined = FACILITY_TABS[activeIndex];

  if (!tab) {
    return <Navigate to={facilityPath(facilityId, FACILITY_TABS[0].segment)} replace />;
  }

  return (
    <div className="w-full min-w-0 space-y-4">
      <ScreenHeading pageName={t('facilities.page.title')} items={[]} />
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
                    navigate(facilityPath(facilityId, selected.segment));
                  }
                }}
              />
            </nav>
            <section aria-labelledby={tabHeadingId} className="mt-4 min-w-0">
              <h3
                id={tabHeadingId}
                className="m-0 text-base font-bold leading-6 text-[var(--text)]"
              >
                {t(tab.labelKey)}
              </h3>
              {tab.segment === 'chart' ? (
                <div className="mt-4">
                  <FacilityChartTab facility={details.data} />
                </div>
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
