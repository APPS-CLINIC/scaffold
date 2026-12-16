import { baseApi, downloadFileFromResponse } from '@/api/baseApi';
import { FACILITY_LOAD_STATE } from './facilities.types';
import type {
  FacilityChildrenResponse,
  FacilityCurrency,
  FacilityDetailsResponse,
  FacilityLoadState,
  FacilityNode,
  FacilityNodeDto,
  FacilityQuery,
  FacilityRootsResponse,
  FacilitySnapshot,
  FacilityUsage,
  FacilityUsagePeriod,
  FacilityUsageResponse,
  FacilityUtilization,
} from './facilities.types';

/** The facilities of one customer for the list's search and filters. */
export interface FacilitiesRequest {
  customerId: string;
  query: FacilityQuery;
}

/** A further page of the roots (`parentKey: null`) or a page of one occurrence's children. */
export interface FacilityChildrenRequest extends FacilitiesRequest {
  parentKey: string | null;
  cursor?: string;
}

/**
 * A facility's limit by day, month or year, from `from` to `to`, both included: `YYYY-MM-DD`
 * for days, `YYYY-MM` for months and `YYYY` for years.
 */
export interface FacilityUsageRequest {
  facilityId: string;
  period: FacilityUsagePeriod;
  from: string;
  to: string;
}

export interface FacilityUsageExportRequest extends FacilityUsageRequest {
  /** The language of the column headers. */
  locale: string;
}

/**
 * Saves the file the export answers with. A failed export answers with an error message
 * instead, which becomes the error's data rather than a file.
 */
async function handleUsageExportResponse(response: Response): Promise<unknown> {
  if (!response.ok) return response.text();
  await downloadFileFromResponse(response, 'facility-usage.xlsx');
  return undefined;
}

/** Export request for the chart's data: the same periods and range the chart shows. */
export function exportFacilityUsageRequest({
  facilityId,
  period,
  from,
  to,
  locale,
}: FacilityUsageExportRequest): {
  url: string;
  method: string;
  headers: Record<string, string>;
  responseHandler: (response: Response) => Promise<unknown>;
} {
  return {
    url:
      `facilities/${encodeURIComponent(facilityId)}/usage/export?` +
      new URLSearchParams({ period, from, to }),
    method: 'GET',
    headers: { 'Accept-Language': locale },
    responseHandler: handleUsageExportResponse,
  };
}

/** A facility's limit as the chart draws it, in whole units of its contract currency. */
export interface FacilityUsageData {
  currency: FacilityCurrency;
  usage: FacilityUsage;
  utilization: FacilityUtilization;
}

/** The customer's facilities as the table keeps them, with the pages loaded so far merged in. */
export interface CustomerFacilitiesData {
  /** The first answer as it came, for the matches it asks to reveal. */
  response: FacilityRootsResponse;
  snapshot: FacilitySnapshot;
  nextRootCursor: string | null;
  /** The root list is never unloaded: the first page arrives with the response. */
  rootPageState: Exclude<FacilityLoadState, typeof FACILITY_LOAD_STATE.unloaded>;
}

function fromDto(node: FacilityNodeDto): FacilityNode {
  return {
    ...node,
    children: [],
    childrenState: node.hasChildren ? FACILITY_LOAD_STATE.unloaded : FACILITY_LOAD_STATE.loaded,
    nextCursor: null,
  };
}

function find(nodes: readonly FacilityNode[], key: string): FacilityNode | undefined {
  for (const node of nodes) {
    if (node.key === key) return node;
    const child = find(node.children, key);
    if (child) return child;
  }
}

const customerFacilitiesPath = (customerId: string) =>
  `customers/${encodeURIComponent(customerId)}/facilities`;

/** `q`, each filter value as its own param, and the page cursor; empty values are left out. */
function listSearch({ q, filters }: FacilityQuery, cursor?: string): string {
  const search = new URLSearchParams();
  if (q) search.set('q', q);
  for (const [key, values] of Object.entries(filters)) {
    for (const value of values) search.append(key, value);
  }
  if (cursor) search.set('cursor', cursor);
  const text = search.toString();
  return text ? '?' + text : '';
}

const rootsApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    getFacilities: builder.query<CustomerFacilitiesData, FacilitiesRequest>({
      query: ({ customerId, query }) => customerFacilitiesPath(customerId) + listSearch(query),
      transformResponse: (response: FacilityRootsResponse) => ({
        response,
        nextRootCursor: response.nextCursor,
        rootPageState: FACILITY_LOAD_STATE.loaded,
        snapshot: {
          asOf: response.asOf,
          summaries: response.summaries,
          view: response.view,
          nodes: response.nodes.map(fromDto),
        },
      }),
    }),
  }),
});

export const facilitiesApi = rootsApi.injectEndpoints({
  endpoints: (builder) => ({
    getFacilityChildren: builder.query<FacilityChildrenResponse, FacilityChildrenRequest>({
      query: ({ customerId, query, parentKey, cursor }) =>
        customerFacilitiesPath(customerId) +
        (parentKey === null ? '' : `/${encodeURIComponent(parentKey)}/children`) +
        listSearch(query, cursor),
      // The page goes into the customer's facilities, where the table reads it.
      async onQueryStarted(arg, { dispatch, queryFulfilled, getCacheEntry }) {
        const list = { customerId: arg.customerId, query: arg.query };
        const pending = dispatch(
          rootsApi.util.updateQueryData('getFacilities', list, (draft) => {
            if (arg.parentKey === null) {
              draft.rootPageState = FACILITY_LOAD_STATE.loading;
              return;
            }
            const node = find(draft.snapshot.nodes, arg.parentKey);
            if (node) node.childrenState = FACILITY_LOAD_STATE.loading;
          }),
        );
        try {
          const { data } = await queryFulfilled;
          dispatch(
            rootsApi.util.updateQueryData('getFacilities', list, (draft) => {
              if (arg.parentKey === null) {
                const previous = new Map(draft.snapshot.nodes.map((node) => [node.key, node]));
                for (const node of data.nodes)
                  if (!previous.has(node.key)) previous.set(node.key, fromDto(node));
                draft.snapshot.nodes = [...previous.values()];
                draft.nextRootCursor = data.nextCursor;
                draft.rootPageState = FACILITY_LOAD_STATE.loaded;
                return;
              }
              const node = find(draft.snapshot.nodes, arg.parentKey);
              if (!node) return;
              const previous = new Map(node.children.map((child) => [child.key, child]));
              for (const child of data.nodes)
                if (!previous.has(child.key)) previous.set(child.key, fromDto(child));
              node.children = [...previous.values()];
              node.childrenState = FACILITY_LOAD_STATE.loaded;
              node.nextCursor = data.nextCursor;
            }),
          );
        } catch {
          const error = getCacheEntry().error;
          if (error && 'name' in error && error.name === 'AbortError') {
            pending.undo();
            return;
          }
          dispatch(
            rootsApi.util.updateQueryData('getFacilities', list, (draft) => {
              if (arg.parentKey === null) {
                draft.rootPageState = FACILITY_LOAD_STATE.error;
                return;
              }
              const node = find(draft.snapshot.nodes, arg.parentKey);
              if (node) node.childrenState = FACILITY_LOAD_STATE.error;
            }),
          );
        }
      },
    }),
    getFacility: builder.query<FacilityDetailsResponse, string>({
      query: (facilityId) => `facilities/${encodeURIComponent(facilityId)}`,
    }),
    getFacilityUsage: builder.query<FacilityUsageData, FacilityUsageRequest>({
      query: ({ facilityId, period, from, to }) =>
        `facilities/${encodeURIComponent(facilityId)}/usage?` +
        new URLSearchParams({ period, from, to }),
      // Amounts come in minor units; the chart takes whole ones. Days stay text in the cache.
      transformResponse: ({ currency, period, points, utilization }: FacilityUsageResponse) => ({
        currency,
        usage: {
          period,
          starts: points.map((point) => point.start),
          granted: points.map((point) => point.grantedMinor / 100),
          used: points.map((point) => point.usedMinor / 100),
          available: points.map((point) => point.availableMinor / 100),
          exceeded: points.map((point) => point.exceededMinor / 100),
          maxUtilization: points.map((point) => point.maxUtilizationMinor / 100),
        },
        utilization: {
          average: utilization.averageMinor / 100,
          max: utilization.maxMinor / 100,
        },
      }),
    }),
    exportFacilityUsage: builder.mutation<void, FacilityUsageExportRequest>({
      query: exportFacilityUsageRequest,
    }),
  }),
});

export const {
  useExportFacilityUsageMutation,
  useGetFacilitiesQuery,
  useLazyGetFacilityChildrenQuery,
  useGetFacilityQuery,
  useGetFacilityUsageQuery,
} = facilitiesApi;
