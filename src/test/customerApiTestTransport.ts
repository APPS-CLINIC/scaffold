import { vi } from 'vitest';
import {
  createCustomerResponseFixture,
  customerFirstPageResponse,
} from '@/dev/previewData/customers.fixture';
import type { CustomerResponse, PageResponse } from '@/features/customers/customers.types';
import {
  advisorsByType,
  groupsByList,
  lendingTeams,
  staticDictionariesByLanguage,
} from './customerFilterDictionaries.fixture';

const NativeRequest = globalThis.Request;
const CUSTOMER_API_PATH = '/api/v1/customers';
const TEST_ORIGIN = 'https://app.test';

class AbsoluteTestRequest extends NativeRequest {
  constructor(input: RequestInfo | URL, init?: RequestInit) {
    const requestInit = init ? { ...init, signal: undefined } : undefined;
    super(typeof input === 'string' ? new URL(input, TEST_ORIGIN) : input, requestInit);
  }
}

const carrefourPage: PageResponse<CustomerResponse> = {
  content: [
    createCustomerResponseFixture(34105, 'CARREFOUR POLAND SP. Z O.O.', {
      shortName: 'CARREFOUR POLAND',
    }),
  ],
  page: { size: 10, number: 0, totalElements: 1, totalPages: 1 },
};

/** What a search for `bank` returns: a type and a TS status the dictionaries have labels for. */
const investmentBankPage: PageResponse<CustomerResponse> = {
  content: [
    createCustomerResponseFixture(38109, 'NORTHERN INVESTMENT BANK S.A.', {
      type: 'INVESTMENT_BANK',
      tsPriceConditionStatus: 'NO_CONTRACT_END_DATE',
    }),
  ],
  page: { size: 10, number: 0, totalElements: 1, totalPages: 1 },
};

const archivalPage: PageResponse<CustomerResponse> = {
  content: [
    createCustomerResponseFixture(25788, 'OZAROW CEMENT S.A.', { status: 'ARCHIVAL' }),
    createCustomerResponseFixture(35106, 'ARCHIVAL CUSTOMER TWO', { status: 'ARCHIVAL' }),
    createCustomerResponseFixture(36107, 'ARCHIVAL CUSTOMER THREE', { status: 'ARCHIVAL' }),
    createCustomerResponseFixture(37108, 'ARCHIVAL CUSTOMER FOUR', { status: 'ARCHIVAL' }),
  ],
  page: { size: 10, number: 0, totalElements: 4, totalPages: 1 },
};

/** What a search for `nobody` or the `TECHNICAL_RECORD` type returns. */
const noCustomersPage: PageResponse<CustomerResponse> = {
  content: [],
  page: { size: 10, number: 0, totalElements: 0, totalPages: 0 },
};

function getTestResponse(searchParams: URLSearchParams): PageResponse<CustomerResponse> {
  if (searchParams.get('query') === 'nobody') return noCustomersPage;
  if (searchParams.getAll('type').join() === 'TECHNICAL_RECORD') return noCustomersPage;
  if (searchParams.get('query') === 'carrefour') return carrefourPage;
  if (searchParams.get('query') === 'bank') return investmentBankPage;
  if (searchParams.getAll('status').join() === 'ARCHIVAL') return archivalPage;
  return customerFirstPageResponse;
}

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

const nameContains = (search: string | null) => (entry: { name: string }) =>
  search === null || entry.name.toLowerCase().includes(search.toLowerCase());

/** The page `page` of `size` entries whose names contain `name`, as the list endpoints serve it. */
function listPage<T extends { name: string }>(entries: readonly T[], params: URLSearchParams) {
  const found = entries.filter(nameContains(params.get('name')));
  const number = Number(params.get('page') ?? 0);
  const size = Number(params.get('size') ?? 10);
  return {
    content: found.slice(number * size, (number + 1) * size),
    page: { size, number, totalElements: found.length, totalPages: Math.ceil(found.length / size) },
  };
}

/** The dictionary endpoints the customer filters read, or `undefined` for another path. */
function getDictionaryResponse(request: Request, url: URL): Response | undefined {
  if (url.pathname === '/api/dictionaries') {
    const dictionaries = staticDictionariesByLanguage[request.headers.get('Accept-Language') ?? ''];
    return dictionaries === undefined
      ? json({ message: 'Unsupported language code' }, 400)
      : json(dictionaries);
  }
  const groupList = /^\/api\/v1\/(internalGroups|corporateGroups)$/.exec(url.pathname)?.[1];
  if (groupList !== undefined) {
    return json(listPage(groupsByList[groupList] ?? [], url.searchParams));
  }
  if (url.pathname === '/api/v1/teams') return json(listPage(lendingTeams, url.searchParams));
  if (url.pathname === '/api/v1/users') {
    const advisors = url.searchParams
      .getAll('advisorType')
      .flatMap((type) => advisorsByType[type] ?? []);
    return json(listPage(advisors, url.searchParams));
  }
  return undefined;
}

let heldCustomerLists: Promise<void> | null = null;

/** Holds every customer list answer from now on until `release`, to show a slow service. */
export function holdCustomerListResponses(): { release: () => void } {
  let release = () => {};
  heldCustomerLists = new Promise((resolve) => {
    release = () => {
      heldCustomerLists = null;
      resolve();
    };
  });
  return { release };
}

/** Install a static HTTP test double; production code always calls the real backend. */
export function installCustomerApiTestTransport() {
  vi.stubGlobal('Request', AbsoluteTestRequest);
  heldCustomerLists = null;

  const fetchMock = vi.fn(
    async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
      const request =
        input instanceof NativeRequest ? input : new NativeRequest(new URL(String(input)), init);
      const requestUrl = new URL(request.url);

      const dictionaryResponse = getDictionaryResponse(request, requestUrl);
      if (dictionaryResponse !== undefined) return dictionaryResponse;

      if (requestUrl.pathname !== CUSTOMER_API_PATH) {
        return new Response(JSON.stringify({ message: 'Not found' }), {
          status: 404,
          headers: { 'Content-Type': 'application/json' },
        });
      }

      if (heldCustomerLists !== null) await heldCustomerLists;
      return new Response(JSON.stringify(getTestResponse(requestUrl.searchParams)), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    },
  );

  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}
