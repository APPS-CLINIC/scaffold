import { baseApi, downloadFileFromResponse } from '@/api/baseApi';
import { mapFmLimitsResponse } from './fmLimits.adapter';
import type { FmLimits, FmLimitsResponse } from './fmLimits.types';

export interface FmLimitsExportRequest {
  customerId: string;
  /** The language of the column headers. */
  locale: string;
}

/**
 * Saves the file the export answers with. A failed export answers with an error message
 * instead, which becomes the error's data rather than a file.
 */
async function handleExportResponse(response: Response): Promise<unknown> {
  if (!response.ok) return response.text();
  await downloadFileFromResponse(response, 'fm-limits.xlsx');
  return undefined;
}

/**
 * Export request for every FM limit of a customer. It carries no limit type on purpose: the
 * file always holds all types, whatever the screen is narrowed to.
 */
export function exportFmLimitsRequest({ customerId, locale }: FmLimitsExportRequest): {
  url: string;
  method: string;
  headers: Record<string, string>;
  responseHandler: (response: Response) => Promise<unknown>;
} {
  return {
    url: `customers/${encodeURIComponent(customerId)}/fm-limits/export`,
    method: 'GET',
    headers: { 'Accept-Language': locale },
    responseHandler: handleExportResponse,
  };
}

export const fmLimitsApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    getFmLimits: builder.query<FmLimits, string>({
      // One answer holds every limit type; the screen narrows it without another request.
      query: (customerId) => `customers/${encodeURIComponent(customerId)}/fm-limits`,
      transformResponse: (response: FmLimitsResponse) => mapFmLimitsResponse(response),
    }),
    exportFmLimits: builder.mutation<void, FmLimitsExportRequest>({
      query: exportFmLimitsRequest,
    }),
  }),
});

export const { useGetFmLimitsQuery, useExportFmLimitsMutation } = fmLimitsApi;
