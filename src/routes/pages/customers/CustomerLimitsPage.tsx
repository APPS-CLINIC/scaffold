import { Navigate, useNavigate, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  CustomerLimitsView,
  DEFAULT_CUSTOMER_LIMITS_PART,
  findCustomerLimitsPart,
} from '@/features/customers';
import { CustomerDetailFallbackPage } from './CustomerDetailFallbackPage';
import { useCustomerId } from './useCustomerId';

function limitsPartPath(customerId: string, segment: string): string {
  return `/customers/${encodeURIComponent(customerId)}/limits/${segment}`;
}

/** Route content for the limits tab; the splat segment selects the part being shown. */
export function CustomerLimitsPage() {
  const { t } = useTranslation();
  const id = useCustomerId();
  const navigate = useNavigate();
  const segment = useParams()['*'] ?? '';
  const part = findCustomerLimitsPart(segment);

  if (segment === '') {
    return <Navigate to={limitsPartPath(id, DEFAULT_CUSTOMER_LIMITS_PART.segment)} replace />;
  }

  if (!part) return <CustomerDetailFallbackPage />;

  return (
    <section aria-labelledby="customer-limits-title">
      <h2 id="customer-limits-title" className="sr-only">
        {t('nav.customerDetail.limits')}
      </h2>
      <CustomerLimitsView
        customerId={id}
        part={part}
        onSelectPart={(selected) => navigate(limitsPartPath(id, selected.segment))}
      />
    </section>
  );
}
