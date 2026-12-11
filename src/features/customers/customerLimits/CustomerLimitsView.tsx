import { Suspense, lazy } from 'react';
import { useTranslation } from 'react-i18next';
import { LoadingSpinner } from '@/ui';
import { CustomerPartsCard } from '../customerDetails/CustomerPartsCard';
import { CustomerFmLimits } from './CustomerFmLimits';
import {
  CUSTOMER_FACILITIES_PART,
  CUSTOMER_FM_LIMITS_PART,
  CUSTOMER_LIMITS_PARTS,
  type CustomerLimitsPart,
} from './customerLimits.parts';

// Loaded with the facilities part only, so their table stays out of the other parts' bundle.
const CustomerFacilities = lazy(async () => {
  const { CustomerFacilities } = await import('@/features/facilities/CustomerFacilities');
  return { default: CustomerFacilities };
});

export interface CustomerLimitsViewProps {
  customerId: string;
  part: CustomerLimitsPart;
  onSelectPart: (part: CustomerLimitsPart) => void;
}

/** Route content for the limits tab: one card holding the part menu and the active part. */
export function CustomerLimitsView({ customerId, part, onSelectPart }: CustomerLimitsViewProps) {
  const { t } = useTranslation();

  return (
    <CustomerPartsCard
      groupLabelKey="customers.details.limits.ariaLabel"
      menuLabelKey="customers.details.limits.menuAriaLabel"
      parts={CUSTOMER_LIMITS_PARTS}
      activePart={part}
      onSelectPart={onSelectPart}
    >
      <h3 className="m-0 text-base font-bold leading-6 text-[var(--text)]">{t(part.labelKey)}</h3>
      {part.id === CUSTOMER_FM_LIMITS_PART.id ? (
        // Keyed by the customer, so another one opens on every type with its sections collapsed.
        <CustomerFmLimits key={customerId} customerId={customerId} />
      ) : part.id === CUSTOMER_FACILITIES_PART.id ? (
        <div className="mt-2 min-w-0">
          <Suspense fallback={<LoadingSpinner size="16" />}>
            <CustomerFacilities customerId={customerId} />
          </Suspense>
        </div>
      ) : (
        <p className="mt-2 text-[var(--muted)]">{t('section.placeholder')}</p>
      )}
    </CustomerPartsCard>
  );
}
