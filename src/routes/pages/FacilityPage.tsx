import { Suspense, lazy, useId } from 'react';
import type { SetStateAction } from 'react';
import { Navigate, useNavigate, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { FacilityCard, LoadFailed } from '@/features/facilities';
import { useGetFacilityQuery } from '@/features/facilities/facilities.api';
import { customerFacilitiesPath, facilityPath } from '@/features/facilities/facilityPath';
import type { MessageKey } from '@/i18n/messages/pl';
import { Card, LoadingSpinner, ScreenHeading, TabMenu } from '@/ui';
import { useHeadingLinkCapture } from './customers/useHeadingLinkCapture';

// Loaded when the chart tab opens, with its chart, date range and utilization tiles.
const FacilityUsageChartTab = lazy(async () => {
  const { FacilityUsageChartTab } =
    await import('@/features/facilities/usageChart/FacilityUsageChartTab');
  return { default: FacilityUsageChartTab };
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
                <Suspense fallback={<LoadingSpinner size="16" />}>
                  <FacilityUsageChartTab facility={details.data} />
                </Suspense>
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
