/** The Facilities preview's URL until the backend exists. */
export const FACILITIES_PREVIEW_PATH = '/facilities';

/** A facility's chart in the preview. */
export function facilityChartPath(facilityId: string): string {
  return FACILITIES_PREVIEW_PATH + '/' + encodeURIComponent(facilityId) + '/chart';
}
