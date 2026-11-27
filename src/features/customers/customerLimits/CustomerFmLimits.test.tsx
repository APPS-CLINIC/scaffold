import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import * as baseApiModule from '@/api/baseApi';
import i18n from '@/i18n';
import { formatDmyDate } from '@/i18n/dateFormats';
import { renderWithProviders } from '@/test/renderWithProviders';
import { mockTableContainerWidth } from '@/test/tableLayout';
import { CustomerFmLimits } from './CustomerFmLimits';
import * as adapterModule from './fmLimits.adapter';

const NativeRequest = globalThis.Request;
const TEST_ORIGIN = 'https://app.test';
const EXPORT_PATH = '/api/v1/customers/23997/fm-limits/export';

class AbsoluteTestRequest extends NativeRequest {
  constructor(input: RequestInfo | URL, init?: RequestInit) {
    const requestInit = init ? { ...init, signal: undefined } : undefined;
    super(typeof input === 'string' ? new URL(input, TEST_ORIGIN) : input, requestInit);
  }
}

let fetchMock: ReturnType<typeof vi.fn<(input: RequestInfo | URL) => Promise<Response>>>;

/** Requests sent to the export, whatever else the app asks the service for. */
const exportRequests = () =>
  fetchMock.mock.calls
    .map(([request]) => request)
    .filter((request): request is Request => request instanceof Request)
    .filter((request) => new URL(request.url).pathname === EXPORT_PATH);

const sectionNames = () =>
  screen.queryAllByRole('heading', { level: 4 }).map((heading) => heading.textContent);

beforeEach(async () => {
  mockTableContainerWidth(1200);
  vi.stubGlobal('Request', AbsoluteTestRequest);
  fetchMock = vi.fn(async () => new Response(new Blob(['xlsx'])));
  vi.stubGlobal('fetch', fetchMock);
  await i18n.changeLanguage('en');
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('CustomerFmLimits', () => {
  it('loads every limit type at once and shows the day the limits are valid for', async () => {
    renderWithProviders(<CustomerFmLimits customerId="23997" />);

    expect(sectionNames()).toEqual([]);
    expect(await screen.findAllByRole('heading', { level: 4 })).toHaveLength(6);
    expect(screen.getByText(formatDmyDate(new Date(2026, 5, 12), 'en'))).toBeInTheDocument();
    expect(screen.getByText('Refresh')).toBeInTheDocument();
  });

  it('narrows the loaded limits without reading them again', async () => {
    const read = vi.spyOn(adapterModule, 'mapFmLimitsResponse');
    const user = userEvent.setup();
    renderWithProviders(<CustomerFmLimits customerId="23997" />);
    await screen.findAllByRole('heading', { level: 4 });
    const requestsBefore = fetchMock.mock.calls.length;

    await user.click(
      within(screen.getByRole('group', { name: 'Limit type filter' })).getByText('Pre-settlement'),
    );

    expect(sectionNames()).toEqual(['Pre-settlement · Local', 'Pre-settlement · Global']);
    // One answer serves every choice of the chips.
    expect(read).toHaveBeenCalledOnce();
    expect(fetchMock.mock.calls).toHaveLength(requestsBefore);
  });

  it('downloads every limit type, also while the chips narrow the screen', async () => {
    const user = userEvent.setup();
    const download = vi
      .spyOn(baseApiModule, 'downloadFileFromResponse')
      .mockResolvedValue(undefined);
    renderWithProviders(<CustomerFmLimits customerId="23997" />);
    await screen.findAllByRole('heading', { level: 4 });

    await user.click(
      within(screen.getByRole('group', { name: 'Limit type filter' })).getByText('Settlement'),
    );
    await user.click(screen.getByRole('button', { name: 'Download (xlsx)' }));

    expect(await screen.findByText('The FM limits have been downloaded')).toBeInTheDocument();
    const [request] = exportRequests();
    expect(exportRequests()).toHaveLength(1);
    expect(new URL(request?.url ?? '').search).toBe('');
    expect(request?.headers.get('Accept-Language')).toBe('en');
    expect(download).toHaveBeenCalledOnce();
  });

  it('says so when the download fails', async () => {
    const user = userEvent.setup();
    fetchMock.mockResolvedValueOnce(new Response('Unavailable', { status: 503 }));
    renderWithProviders(<CustomerFmLimits customerId="23997" />);
    await screen.findAllByRole('heading', { level: 4 });

    await user.click(screen.getByRole('button', { name: 'Download (xlsx)' }));

    expect(await screen.findByText(i18n.t('customers.export.failed'))).toBeInTheDocument();
    await waitFor(() => expect(exportRequests()).toHaveLength(1));
  });

  it('starts one download while one is on its way, and another once it is done', async () => {
    const user = userEvent.setup();
    vi.spyOn(baseApiModule, 'downloadFileFromResponse').mockResolvedValue(undefined);
    let answer: (response: Response) => void = () => undefined;
    fetchMock.mockImplementationOnce(
      () =>
        new Promise<Response>((resolve) => {
          answer = resolve;
        }),
    );
    renderWithProviders(<CustomerFmLimits customerId="23997" />);
    await screen.findAllByRole('heading', { level: 4 });
    const download = screen.getByRole('button', { name: 'Download (xlsx)' });

    await user.dblClick(download);
    expect(exportRequests()).toHaveLength(1);

    answer(new Response(new Blob(['xlsx'])));
    expect(await screen.findByText('The FM limits have been downloaded')).toBeInTheDocument();
    expect(exportRequests()).toHaveLength(1);

    await user.click(download);
    await waitFor(() => expect(exportRequests()).toHaveLength(2));
  });
});
