import { afterEach, describe, expect, it, vi } from 'vitest';
import * as baseApiModule from '@/api/baseApi';
import { makeStore } from '@/app/store';
import { exportFmLimitsRequest, fmLimitsApi } from './fmLimits.api';

const NativeRequest = globalThis.Request;
const TEST_ORIGIN = 'https://app.test';

class AbsoluteTestRequest extends NativeRequest {
  constructor(input: RequestInfo | URL, init?: RequestInit) {
    const requestInit = init ? { ...init, signal: undefined } : undefined;
    super(typeof input === 'string' ? new URL(input, TEST_ORIGIN) : input, requestInit);
  }
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('FM limits API', () => {
  it('answers with the six groups in display order without calling the service', async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    const store = makeStore();

    const limits = await store
      .dispatch(fmLimitsApi.endpoints.getFmLimits.initiate('23997'))
      .unwrap();

    expect(limits.groups.map((group) => `${group.limitType}/${group.scope}`)).toEqual([
      'SETTLEMENT/LOCAL',
      'SETTLEMENT/GLOBAL',
      'PRE_SETTLEMENT/LOCAL',
      'PRE_SETTLEMENT/GLOBAL',
      'MONEY_MARKET/LOCAL',
      'MONEY_MARKET/GLOBAL',
    ]);
    expect(limits.groups.map((group) => group.limits.length)).toEqual([4, 4, 10, 10, 12, 12]);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('hands every caller its own copy of the answer', async () => {
    const first = await makeStore()
      .dispatch(fmLimitsApi.endpoints.getFmLimits.initiate('23997'))
      .unwrap();
    const second = await makeStore()
      .dispatch(fmLimitsApi.endpoints.getFmLimits.initiate('23997'))
      .unwrap();

    expect(second).toEqual(first);
    expect(second.groups[0]).not.toBe(first.groups[0]);
  });

  it('builds the export request for one customer, without a limit type', () => {
    const request = exportFmLimitsRequest({ customerId: 'customer/42 #main', locale: 'pl' });

    expect(request).toMatchObject({
      url: 'customers/customer%2F42%20%23main/fm-limits/export',
      method: 'GET',
      headers: { 'Accept-Language': 'pl' },
    });
    expect(request.url).not.toContain('?');
  });

  it('saves the file the export answers with', async () => {
    vi.stubGlobal('Request', AbsoluteTestRequest);
    const fetchMock = vi.fn(
      async (_input: RequestInfo | URL): Promise<Response> => new Response(new Blob(['xlsx'])),
    );
    vi.stubGlobal('fetch', fetchMock);
    const download = vi
      .spyOn(baseApiModule, 'downloadFileFromResponse')
      .mockResolvedValue(undefined);

    await makeStore()
      .dispatch(
        fmLimitsApi.endpoints.exportFmLimits.initiate({ customerId: '23997', locale: 'en' }),
      )
      .unwrap();

    const request = fetchMock.mock.calls[0]?.[0] as Request;
    expect(new URL(request.url).pathname).toBe('/api/v1/customers/23997/fm-limits/export');
    expect(new URL(request.url).search).toBe('');
    expect(request.headers.get('Accept-Language')).toBe('en');
    expect(download).toHaveBeenCalledWith(expect.any(Response), 'fm-limits.xlsx');
  });

  it('fails without saving a file when the export answers with an error', async () => {
    vi.stubGlobal('Request', AbsoluteTestRequest);
    vi.stubGlobal(
      'fetch',
      vi.fn(async (): Promise<Response> => new Response('Unavailable', { status: 503 })),
    );
    const download = vi
      .spyOn(baseApiModule, 'downloadFileFromResponse')
      .mockResolvedValue(undefined);

    const result = await makeStore().dispatch(
      fmLimitsApi.endpoints.exportFmLimits.initiate({ customerId: '23997', locale: 'en' }),
    );

    expect(result.error).toMatchObject({ status: 503, data: 'Unavailable' });
    expect(download).not.toHaveBeenCalled();
  });
});
