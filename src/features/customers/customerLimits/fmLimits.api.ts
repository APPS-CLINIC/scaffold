import { baseApi, downloadFileFromResponse } from '@/api/baseApi';
import { mapFmLimitsResponse } from './fmLimits.adapter';
import type { FmLimits, FmLimitsResponse } from './fmLimits.types';

/**
 * The service does not have the FM limits request yet, so the answer is the example
 * response. Loaded on demand, it stays out of the bundle of every other screen.
 */
async function readFmLimitsResponse(): Promise<FmLimitsResponse> {
  const { fmLimitsResponseFixture } = await import('@/dev/fmLimits/fmLimits.fixture');

  return structuredClone(fmLimitsResponseFixture);
}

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
      // Once the service has the request, `query` for `customers/{id}/fm-limits` with
      // `transformResponse: mapFmLimitsResponse` takes the place of this function.
      queryFn: async () => {
        try {
          return { data: mapFmLimitsResponse(await readFmLimitsResponse()) };
        } catch {
          return { error: { status: 'CUSTOM_ERROR', error: 'Could not load the FM limits' } };
        }
      },
    }),
    exportFmLimits: builder.mutation<void, FmLimitsExportRequest>({
      query: exportFmLimitsRequest,
    }),
  }),
});

export const { useGetFmLimitsQuery, useExportFmLimitsMutation } = fmLimitsApi;
