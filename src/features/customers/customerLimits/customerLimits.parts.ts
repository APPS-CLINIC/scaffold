import type { CustomerSectionPart } from '../customerDetails/CustomerPartsCard';

export type CustomerLimitsPart = CustomerSectionPart;

/**
 * Parts of the limits section, in menu order. They are not navigation-manifest items: the menu
 * lives inside the page, below the customer sidebar item it belongs to. The segment is the last
 * URL segment, so a part survives a reload and a shared link.
 */
export const CUSTOMER_LIMITS_PARTS = [
  {
    id: 'summary',
    segment: 'summary',
    labelKey: 'customers.details.limits.part.summary',
  },
  {
    id: 'fm',
    segment: 'fm',
    labelKey: 'customers.details.limits.part.fm',
  },
  {
    id: 'facilities',
    segment: 'facilities',
    labelKey: 'customers.details.limits.part.facilities',
  },
] as const satisfies readonly CustomerLimitsPart[];

export const DEFAULT_CUSTOMER_LIMITS_PART = CUSTOMER_LIMITS_PARTS[0];

export const CUSTOMER_FM_LIMITS_PART = CUSTOMER_LIMITS_PARTS[1];

export const CUSTOMER_FACILITIES_PART = CUSTOMER_LIMITS_PARTS[2];

export function findCustomerLimitsPart(segment: string): CustomerLimitsPart | undefined {
  return CUSTOMER_LIMITS_PARTS.find((part) => part.segment === segment);
}
