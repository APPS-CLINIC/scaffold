/** A facility's page, opened from a customer's facilities, on one of its tabs or on the first one. */
export function facilityPath(customerId: string, facilityId: string, tab?: string): string {
  return (
    '/customers/' +
    encodeURIComponent(customerId) +
    '/facilities/' +
    encodeURIComponent(facilityId) +
    (tab ? '/' + tab : '')
  );
}

/** The customer's facilities, where a facility page leads back to. */
export function customerFacilitiesPath(customerId: string): string {
  return '/customers/' + encodeURIComponent(customerId) + '/limits/facilities';
}
