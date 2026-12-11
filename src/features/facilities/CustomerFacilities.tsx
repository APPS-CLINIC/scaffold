import { useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import { Button } from '@/ui';
import { FACILITY_LOAD_STATE } from './facilities.types';
import type { FacilityIndicator, FacilityRow, FacilitySnapshot } from './facilities.types';
import { FacilitiesView } from './FacilitiesView';
import type { FacilitiesViewProps } from './FacilitiesView';
import { facilityPath } from './facilityPath';
import { LoadFailed } from './LoadFailed';
import { useCustomerFacilities } from './useCustomerFacilities';

const EMPTY_SNAPSHOT: FacilitySnapshot = { asOf: '', nodes: [], summaries: [] };

/** The tab of the facility page that holds what an indicator lists; the rest are in its details. */
const INDICATOR_TABS: Partial<Record<FacilityIndicator, string>> = {
  creditAccounts: 'credit-accounts',
  collaterals: 'collaterals',
  structure: 'structure',
};

export interface CustomerFacilitiesProps extends Pick<FacilitiesViewProps, 'variant'> {
  customerId: string;
}

/** The customer's facilities as a tree; a facility opens on its own page, for this customer. */
export function CustomerFacilities({ customerId, variant }: CustomerFacilitiesProps) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const {
    data,
    previousData,
    isError,
    refetch,
    tableLoading,
    toolbarReady,
    loadChildren,
    loadMoreRoots,
    expandToLevel,
  } = useCustomerFacilities(customerId);
  // Stable callbacks keep the view's memoised table config, so cells are not rebuilt per render.
  const getFacilityHref = useCallback(
    (facility: FacilityRow) => facilityPath(customerId, facility.id),
    [customerId],
  );
  const openRelated = useCallback(
    (facility: FacilityRow, indicator: FacilityIndicator) =>
      navigate(facilityPath(customerId, facility.id, INDICATOR_TABS[indicator] ?? 'details')),
    [customerId, navigate],
  );

  return (
    <div className="min-w-0">
      {isError ? <LoadFailed onRetry={() => void refetch()} /> : null}
      <FacilitiesView
        snapshot={data?.snapshot ?? previousData?.snapshot ?? EMPTY_SNAPSHOT}
        variant={variant}
        loading={tableLoading || isError}
        loadingMore={data?.rootPageState === FACILITY_LOAD_STATE.loading}
        toolbarReady={toolbarReady}
        onLoadChildren={loadChildren}
        onExpandToLevel={expandToLevel}
        getFacilityHref={getFacilityHref}
        onOpenRelated={openRelated}
      />
      {data?.nextRootCursor ? (
        <div>
          {data.rootPageState === FACILITY_LOAD_STATE.error ? (
            <p role="alert">{t('facilities.loadFailed')}</p>
          ) : null}
          <Button
            label={t('facilities.moreRoots')}
            style="outline"
            size="medium"
            disabled={data.rootPageState === FACILITY_LOAD_STATE.loading}
            onClick={() => {
              void loadMoreRoots().catch(() => undefined);
            }}
          />
        </div>
      ) : null}
    </div>
  );
}
