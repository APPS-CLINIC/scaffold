import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Route, Routes, useLocation } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import * as baseApiModule from '@/api/baseApi';
import { UrlStateSync } from '@/features/urlState/UrlStateSync';
import i18n from '@/i18n';
import type { ChartProps } from '@/ui';
import { renderWithProviders } from '@/test/renderWithProviders';
import { mockTableContainerWidth } from '@/test/tableLayout';
import { getFacilityPreviewDetails } from '@/dev/facilities/facilitiesPreview.service';
import { buildFacilityUsageResponse } from '@/dev/facilities/facilityUsage.fixture';
import * as simulatedApi from '@/dev/api/simulatedApi';
import { customerFacilitiesPath, facilityPath } from '@/features/facilities/facilityPath';
import { FacilityPage } from './FacilityPage';

// jsdom has no canvas: the chart shows what it was given.
vi.mock('@/ui/chart/EChartsChart', () => ({
  EChartsChart: ({
    kind,
    categories,
    showColumnLabel,
    categoryAxisName,
    series,
    label,
    unit,
    columnTitles,
    exportFileName,
  }: ChartProps) => (
    <figure aria-label={label}>
      <figcaption>
        {kind}: {categories.length} columns, {series.map((item) => item.name).join(' + ')}
      </figcaption>
      <p>
        {unit}: {categories.at(-1)?.replace('\n', ' / ')} ({columnTitles?.at(-1)}), {exportFileName}
      </p>
      <p>
        {categoryAxisName}:{' '}
        {categories
          .filter((_, index) => showColumnLabel?.(index) ?? true)
          .map((name) => name.replace('\n', ' '))
          .join(', ')}
      </p>
    </figure>
  ),
}));

beforeEach(async () => {
  await i18n.changeLanguage('pl');
});

afterEach(() => {
  vi.unstubAllGlobals();
});

const NativeRequest = globalThis.Request;

/** The service's paths are relative; jsdom's fetch needs a whole address. */
class AbsoluteTestRequest extends NativeRequest {
  constructor(input: RequestInfo | URL, init?: RequestInit) {
    const requestInit = init ? { ...init, signal: undefined } : undefined;
    super(typeof input === 'string' ? new URL(input, 'https://app.test') : input, requestInit);
  }
}

function LocationProbe() {
  const location = useLocation();
  return <output aria-label="URL">{location.pathname + location.search}</output>;
}

function renderFacility(path: string) {
  return renderWithProviders(
    <>
      <UrlStateSync />
      <Routes>
        <Route path="/customers/:customerId/facilities/:facilityId/*" element={<FacilityPage />} />
        <Route path="/customers/:id/limits/facilities" element={<h1>Customer facilities</h1>} />
      </Routes>
      <LocationProbe />
    </>,
    { initialEntries: [path] },
  );
}

/** The facility page of F-1006, opened from customer 23997. */
const pageOf = (tab?: string) => facilityPath('23997', '1006', tab);

/** "1 425 000 PLN", with the spaces a query matches. */
const kpi = (value: number) =>
  new Intl.NumberFormat('pl', { maximumFractionDigits: 0, useGrouping: 'always' })
    .format(value)
    .replace(/\s/g, ' ') + ' PLN';

const tabs = () => screen.getByRole('navigation', { name: i18n.t('facilities.page.tabs') });
const findTabs = () => screen.findByRole('navigation', { name: i18n.t('facilities.page.tabs') });

describe('buildFacilityUsageResponse', () => {
  const facility = () => getFacilityPreviewDetails('1006')!.data;

  it('returns the same days for a facility, with use within the granted limit', () => {
    const from = new Date(2025, 11, 8);
    const to = new Date(2026, 11, 7);
    const usage = buildFacilityUsageResponse(facility(), 'day', from, to);
    expect(usage).toEqual(buildFacilityUsageResponse(facility(), 'day', from, to));
    expect(usage.currency).toBe('PLN');
    expect(usage.period).toBe('day');
    expect(usage.points).toHaveLength(365);
    expect(usage.points[0]?.start).toBe('2025-12-08');
    expect(usage.points.at(-1)?.start).toBe('2026-12-07');
    expect(usage.points.at(-1)?.grantedMinor).toBe(facility().amounts.original.grantedMinor);
    usage.points.forEach((day) => {
      expect(day.usedMinor + day.availableMinor).toBe(day.grantedMinor);
      expect(day.exceededMinor).toBeGreaterThanOrEqual(0);
      expect(day.maxUtilizationMinor).toBe(day.usedMinor + day.exceededMinor);
    });
    expect(usage.points.some((day) => day.exceededMinor > 0)).toBe(true);
    // The limit is raised once a year, in late October.
    expect(usage.points.find((day) => day.start === '2026-06-01')?.grantedMinor).toBe(
      Math.round((facility().amounts.original.grantedMinor / 100) * (5 / 6)) * 100,
    );
  });

  it('gives a day the same amounts in any range', () => {
    const month = buildFacilityUsageResponse(
      facility(),
      'day',
      new Date(2026, 10, 7),
      new Date(2026, 11, 7),
    );
    const week = buildFacilityUsageResponse(
      facility(),
      'day',
      new Date(2026, 11, 1),
      new Date(2026, 11, 7),
    );
    expect(week.points).toEqual(month.points.slice(-7));
  });

  it('averages the days of a month or a year, and sums up every day of the range', () => {
    const from = new Date(2025, 11, 1);
    const to = new Date(2026, 1, 28);
    const days = buildFacilityUsageResponse(facility(), 'day', from, to);
    const months = buildFacilityUsageResponse(facility(), 'month', from, to);
    expect(months.points.map((point) => point.start)).toEqual([
      '2025-12-01',
      '2026-01-01',
      '2026-02-01',
    ]);
    const january = days.points.filter((day) => day.start.startsWith('2026-01'));
    const average = (values: number[]) =>
      Math.round(values.reduce((sum, value) => sum + value, 0) / values.length);
    expect(months.points[1]).toEqual({
      start: '2026-01-01',
      grantedMinor: average(january.map((day) => day.grantedMinor)),
      usedMinor: average(january.map((day) => day.usedMinor)),
      availableMinor: average(january.map((day) => day.availableMinor)),
      exceededMinor: average(january.map((day) => day.exceededMinor)),
      maxUtilizationMinor: Math.max(...january.map((day) => day.maxUtilizationMinor)),
    });
    // The tiles count every day, not the months: a short month weighs less.
    expect(months.utilization).toEqual(days.utilization);
    expect(
      buildFacilityUsageResponse(facility(), 'year', from, to).points.map((point) => point.start),
    ).toEqual(['2025-01-01', '2026-01-01']);
  });
});

describe('FacilityPage', () => {
  it('opens on the details tab, under the facility card', async () => {
    renderFacility(pageOf());

    expect(screen.getByRole('status', { name: 'URL' })).toHaveTextContent(pageOf('details'));
    expect(screen.getByRole('heading', { level: 1, name: 'Facility' })).toBeInTheDocument();
    expect(
      await screen.findByRole('heading', { level: 2, name: 'Facility F-1006' }),
    ).toBeInTheDocument();
    expect(screen.getByText('Aktywny')).toBeInTheDocument();
    const value = (label: string) => screen.getByText(label).closest('dt')?.nextElementSibling;
    expect(value('Poziom facility')).toHaveTextContent('6');
    expect(value('Typ')).toHaveTextContent('TERM LOAN');
    expect(value('Waluta facility')).toHaveTextContent('PLN');
    expect(value('Facility poziomu wyższego')).toHaveTextContent('F-1005');
    expect(screen.getByText('Target facility at level six')).toBeInTheDocument();

    expect(
      within(tabs())
        .getAllByRole('button')
        .map((tab) => tab.textContent),
    ).toEqual([
      'Szczegóły facility',
      'Pełna struktura',
      'Rachunki kredytowe',
      'Rachunki bieżące',
      'Zabezpieczenia',
      'Wykres',
      'Struktura wielokliencka',
    ]);
    expect(screen.getByRole('region', { name: 'Szczegóły facility' })).toHaveTextContent(
      i18n.t('section.placeholder'),
    );
    expect(screen.queryByRole('figure')).not.toBeInTheDocument();
  });

  it('leads back to the facilities of the customer it was opened from', async () => {
    const user = userEvent.setup();
    renderFacility(pageOf('details'));

    const back = screen.getByRole('link', { name: i18n.t('customers.details.pageTitle') });
    expect(back.closest('p')).toHaveTextContent('Wróć do:');
    expect(back).toHaveAttribute('href', customerFacilitiesPath('23997'));
    await user.click(back);
    // Inside the app, without loading the page again.
    expect(screen.getByRole('heading', { level: 1, name: 'Customer facilities' })).toBeVisible();
    expect(screen.getByRole('status', { name: 'URL' })).toHaveTextContent(
      customerFacilitiesPath('23997'),
    );
  });

  it("lists the customer's facilities on the full structure tab, its search in the URL", async () => {
    const user = userEvent.setup();
    renderFacility(pageOf('details'));
    await user.click(
      await within(await findTabs()).findByRole('button', { name: 'Pełna struktura' }),
    );

    const section = screen.getByRole('region', { name: 'Pełna struktura' });
    const link = await within(section).findByRole('link', { name: 'F-1001' }, { timeout: 3000 });
    expect(link).toHaveAttribute('href', facilityPath('23997', '1001'));
    expect(within(section).getByRole('columnheader', { name: 'Nazwa klienta' })).toBeVisible();
    expect(
      within(section).queryByRole('group', { name: i18n.t('facilities.groups') }),
    ).not.toBeInTheDocument();
    expect(within(section).queryByRole('region', { name: /^Podsumowanie/ })).toBeNull();

    await user.type(
      within(section).getByPlaceholderText(i18n.t('customers.search.placeholder')),
      'Target',
    );
    // The search belongs to this page's address; revealing the match takes the tree's pages.
    await waitFor(() =>
      expect(screen.getByRole('status', { name: 'URL' })).toHaveTextContent(
        pageOf('structure') + '?q=Target',
      ),
    );
  });

  it('draws days, months or years up to yesterday on the chart tab, with their utilization', async () => {
    const user = userEvent.setup();
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date(2026, 11, 8, 10));
    try {
      renderFacility(pageOf('details'));
      await user.click(await within(await findTabs()).findByRole('button', { name: 'Wykres' }));
      // The tab loads when it opens and counts its days from then.
      await screen.findByRole('heading', { level: 4, name: 'F-1006' });
    } finally {
      vi.useRealTimers();
    }

    expect(screen.getByRole('status', { name: 'URL' })).toHaveTextContent(pageOf('chart'));
    const section = screen.getByRole('region', { name: i18n.t('facilities.chart.title') });
    const chart = await within(section).findByRole('figure', {
      name: i18n.t('facilities.chart.label', { number: 'F-1006' }),
    });
    expect(within(section).getByRole('heading', { level: 4, name: 'F-1006' })).toBeInTheDocument();
    const names = (['granted', 'used', 'available', 'exceeded'] as const).map((id) =>
      i18n.t(`facilities.chart.series.${id}`),
    );
    expect(chart).toHaveTextContent(`barLine: 31 columns, ${names.join(' + ')}`);
    expect(chart).toHaveTextContent('PLN: 7 Gru / 2026 (07.12.2026), facility-F-1006');
    // The first day and the first of every month are labelled under the plot.
    expect(chart).toHaveTextContent('Okres: 7 Lis 2026, 1 Gru 2026');
    expect(within(section).getByRole('button', { name: 'Pobierz (.png)' })).toBeEnabled();

    const modes = within(section).getByRole('group', { name: 'Rodzaj danych' });
    expect(within(modes).getByRole('button', { name: /Dane dzienne/ })).toHaveAttribute(
      'aria-pressed',
      'true',
    );

    // The tiles show the utilization the service sums up over the days drawn.
    const facility = getFacilityPreviewDetails('1006')!.data;
    const { utilization } = buildFacilityUsageResponse(
      facility,
      'day',
      new Date(2026, 10, 7),
      new Date(2026, 11, 7),
    );
    const tile = (name: string) => within(section).getByText(name).closest('div') as HTMLElement;
    expect(tile('Średnie wykorzystanie')).toHaveTextContent(kpi(utilization.averageMinor / 100));
    expect(tile('Maksymalne wykorzystanie')).toHaveTextContent(kpi(utilization.maxMinor / 100));

    // "Show data" draws the chosen days only.
    const range = within(section).getByRole('group', { name: 'Zakres dat' });
    const show = within(range).getByRole('button', { name: 'Pokaż dane' });
    fireEvent.change(within(range).getByLabelText('Od'), { target: { value: '2026-12-01' } });
    expect(
      within(section).getByRole('figure', { name: chart.getAttribute('aria-label')! }),
    ).toHaveTextContent('barLine: 31 columns');
    await user.click(show);
    expect(
      await within(section).findByText(/barLine: 7 columns/, {}, { timeout: 3000 }),
    ).toBeInTheDocument();

    // A start after the end, or a day older than a year, cannot be shown.
    fireEvent.change(within(range).getByLabelText('Od'), { target: { value: '2026-12-07' } });
    fireEvent.change(within(range).getByLabelText('Do'), { target: { value: '2026-12-02' } });
    expect(show).toBeDisabled();
    expect(within(section).getByRole('alert')).toHaveTextContent(
      'Wybierz zakres od 08.12.2025 do 07.12.2026',
    );
    fireEvent.change(within(range).getByLabelText('Od'), { target: { value: '2025-12-01' } });
    fireEvent.change(within(range).getByLabelText('Do'), { target: { value: '2026-12-07' } });
    expect(show).toBeDisabled();
    fireEvent.change(within(range).getByLabelText('Od'), { target: { value: '2025-12-08' } });
    expect(show).toBeEnabled();

    // Months open on the last twelve before yesterday's month and that month, with averages
    // and the highest day of each month.
    await user.click(within(modes).getByRole('button', { name: 'Dane miesięczne' }));
    const months = await within(section).findByRole(
      'figure',
      { name: 'Limit facility F-1006 miesiąc po miesiącu' },
      { timeout: 3000 },
    );
    const periodNames = [
      'średni limit przyznany',
      'średni limit wykorzystany',
      'średni limit dostępny',
      'średni limit przekroczony',
      'maksymalne wykorzystanie',
    ];
    expect(months).toHaveTextContent(`barLine: 13 columns, ${periodNames.join(' + ')}`);
    expect(months).toHaveTextContent('PLN: Gru / 2026 (Grudzień 2026)');
    expect(months).toHaveTextContent('Okres: Gru 2025, Sty 2026, Lut 2026');
    expect(within(range).getByLabelText('Od')).toHaveValue('12.2025');
    expect(within(range).getByLabelText('Do')).toHaveValue('12.2026');
    expect(within(range).getByRole('button', { name: 'Pokaż dane' })).toBeEnabled();

    // Years open on the two before yesterday's year and that year.
    await user.click(within(modes).getByRole('button', { name: 'Dane roczne' }));
    const years = await within(section).findByRole(
      'figure',
      { name: 'Limit facility F-1006 rok po roku' },
      { timeout: 3000 },
    );
    expect(years).toHaveTextContent('barLine: 3 columns');
    expect(years).toHaveTextContent('Okres: 2024, 2025, 2026');
    expect(within(range).getByLabelText('Od')).toHaveValue('2024');
    expect(within(range).getByLabelText('Do')).toHaveValue('2026');
  });

  it('downloads the periods and the range the chart shows as a spreadsheet', async () => {
    // The toast follows the page's size.
    mockTableContainerWidth(1200);
    vi.stubGlobal('Request', AbsoluteTestRequest);
    const fetchMock = vi.fn(async (_input: RequestInfo | URL) => new Response(new Blob(['xlsx'])));
    vi.stubGlobal('fetch', fetchMock);
    const downloadFile = vi
      .spyOn(baseApiModule, 'downloadFileFromResponse')
      .mockResolvedValue(undefined);
    const user = userEvent.setup();
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date(2026, 11, 8, 10));
    try {
      renderFacility(pageOf('chart'));
      await screen.findByRole('heading', { level: 4, name: 'F-1006' });
    } finally {
      vi.useRealTimers();
    }
    const section = screen.getByRole('region', { name: i18n.t('facilities.chart.title') });
    const download = within(section).getByRole('button', { name: 'Pobierz (xlsx)' });
    const exports = () =>
      fetchMock.mock.calls
        .map(([request]) => request)
        .filter((request): request is Request => request instanceof Request)
        .filter((request) => new URL(request.url).pathname.endsWith('/usage/export'));
    const sent = (request: Request | undefined) => {
      const url = new URL(request!.url);
      return {
        path: url.pathname,
        query: Object.fromEntries(url.searchParams),
        language: request!.headers.get('Accept-Language'),
      };
    };

    // A day picked but not shown yet stays out of the file.
    fireEvent.change(within(section).getByLabelText('Od'), { target: { value: '2026-12-01' } });
    await user.click(download);

    expect(await screen.findByText('Pobrano dane wykresu')).toBeInTheDocument();
    expect(exports()).toHaveLength(1);
    expect(sent(exports()[0])).toEqual({
      path: '/api/v1/facilities/1006/usage/export',
      query: { period: 'day', from: '2026-11-07', to: '2026-12-07' },
      language: 'pl',
    });
    expect(downloadFile).toHaveBeenCalledWith(expect.any(Response), 'facility-usage.xlsx');

    // Months send the months shown.
    const modes = within(section).getByRole('group', { name: 'Rodzaj danych' });
    await user.click(within(modes).getByRole('button', { name: 'Dane miesięczne' }));
    await within(section).findByRole(
      'figure',
      { name: 'Limit facility F-1006 miesiąc po miesiącu' },
      { timeout: 3000 },
    );
    await user.click(download);
    await waitFor(() => expect(exports()).toHaveLength(2));
    expect(sent(exports()[1]).query).toEqual({ period: 'month', from: '2025-12', to: '2026-12' });
  });

  it('says so for an unknown facility and shows no tabs', async () => {
    renderFacility(facilityPath('23997', 'missing'));
    expect(await screen.findByText(i18n.t('facilities.page.notFound'))).toBeInTheDocument();
    expect(
      screen.queryByRole('navigation', { name: i18n.t('facilities.page.tabs') }),
    ).not.toBeInTheDocument();
  });

  it('offers to try again when the facility cannot be loaded', async () => {
    const answer = simulatedApi.answerSimulatedRequest;
    vi.spyOn(simulatedApi, 'answerSimulatedRequest')
      .mockImplementationOnce(() =>
        Promise.resolve(Response.json({ message: 'Unavailable' }, { status: 503 })),
      )
      .mockImplementation(answer);
    const user = userEvent.setup();
    renderFacility(pageOf('details'));

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent(i18n.t('facilities.loadFailed'));
    await user.click(
      within(alert).getByRole('button', { name: i18n.t('customers.loading.tryAgain') }),
    );

    expect(
      await screen.findByRole('heading', { level: 2, name: 'Facility F-1006' }),
    ).toBeInTheDocument();
  });
});
