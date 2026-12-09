/** Facility pages open here, outside the customer's navigation. */
export const FACILITY_PATH = '/facilities';

/** A facility's page, on one of its tabs or on the first one. */
export function facilityPath(facilityId: string, tab?: string): string {
  return FACILITY_PATH + '/' + encodeURIComponent(facilityId) + (tab ? '/' + tab : '');
}
