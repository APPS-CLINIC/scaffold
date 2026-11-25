import { useTranslation } from 'react-i18next';
import { parseIsoDate } from '@/i18n/dateFormats';
import { LoadingSpinner, ToastErrorIcon, useToast } from '@/ui';
import { CustomerDataAsOf } from '../customerDetails/CustomerDataAsOf';
import { isAwaitingData } from '../customerDetails/customerDetails.api';
import { FmLimitsView } from './FmLimitsView';
import { EMPTY_FM_LIMITS } from './fmLimits.adapter';
import { useExportFmLimitsMutation, useGetFmLimitsQuery } from './fmLimits.api';

export interface CustomerFmLimitsProps {
  customerId: string;
}

/**
 * The "FM limits" part of the limits section: one request for every limit type of the
 * customer, the data line above the sections and the export of all limits.
 */
export function CustomerFmLimits({ customerId }: CustomerFmLimitsProps) {
  const { t, i18n } = useTranslation();
  const toast = useToast();
  const limitsQuery = useGetFmLimitsQuery(customerId);
  const limits = limitsQuery.currentData ?? EMPTY_FM_LIMITS;
  const [exportFmLimits] = useExportFmLimitsMutation();
  // The limits are valid for the day the answer names. Without that day the line shows when
  // the answer arrived, as it does on the other parts of the customer.
  const asOf = limits.asOf ? parseIsoDate(limits.asOf) : null;

  const handleExport = async () => {
    const notice = toast.show({
      persistent: true,
      icon: <LoadingSpinner size="16" />,
      message: t('customers.export.started'),
    });
    try {
      await exportFmLimits({
        customerId,
        locale: i18n.resolvedLanguage ?? i18n.language,
      }).unwrap();
      notice.update({ message: t('customers.details.limits.fm.export.done') });
    } catch {
      notice.update({ icon: <ToastErrorIcon />, message: t('customers.export.failed') });
    }
  };

  return (
    <div className="mt-2 min-w-0">
      <CustomerDataAsOf
        fulfilledTimeStamp={asOf?.getTime() ?? limitsQuery.fulfilledTimeStamp}
        onRefresh={limitsQuery.refetch}
      />
      <div className="mt-4 min-w-0">
        <FmLimitsView
          groups={limits.groups}
          loading={isAwaitingData(limitsQuery)}
          failed={limitsQuery.isError}
          onExport={() => void handleExport()}
        />
      </div>
    </div>
  );
}
