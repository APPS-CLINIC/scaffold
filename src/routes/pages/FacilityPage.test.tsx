import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Route, Routes, useLocation } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { UrlStateSync } from '@/features/urlState/UrlStateSync';
import i18n from '@/i18n';
import type { ChartProps } from '@/ui';
import { renderWithProviders } from '@/test/renderWithProviders';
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
        {kind}: {categories.length} days, {series.map((item) => item.name).join(' + ')}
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
  it('returns the same days for a facility, with use within the granted limit', () => {
    const facility = getFacilityPreviewDetails('1006')!.data;
    const from = new Date(2025, 11, 8);
    const to = new Date(2026, 11, 7);
    const usage = buildFacilityUsageResponse(facility, from, to);
    expect(usage).toEqual(buildFacilityUsageResponse(facility, from, to));
    expect(usage.currency).toBe('PLN');
    expect(usage.days).toHaveLength(365);
    expect(usage.days[0]?.date).toBe('2025-12-08');
    expect(usage.days.at(-1)?.date).toBe('2026-12-07');
    expect(usage.days.at(-1)?.grantedMinor).toBe(facility.amounts.original.grantedMinor);
    usage.days.forEach((day) => {
      expect(day.usedMinor + day.availableMinor).toBe(day.grantedMinor);
      expect(day.exceededMinor).toBeGreaterThanOrEqual(0);
    });
    expect(usage.days.some((day) => day.exceededMinor > 0)).toBe(true);
    // The limit is raised once a year, in late October.
    expect(usage.days.find((day) => day.date === '2026-06-01')?.grantedMinor).toBe(
      Math.round((facility.amounts.original.grantedMinor / 100) * (5 / 6)) * 100,
    );
  });

  it('gives a day the same amounts in any range', () => {
    const facility = getFacilityPreviewDetails('1006')!.data;
    const month = buildFacilityUsageResponse(
      facility,
      new Date(2026, 10, 7),
      new Date(2026, 11, 7),
    );
    const week = buildFacilityUsageResponse(facility, new Date(2026, 11, 1), new Date(2026, 11, 7));
    expect(week.days).toEqual(month.days.slice(-7));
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

  it('draws the last month up to yesterday on the chart tab, with its utilization', async () => {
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
    expect(chart).toHaveTextContent(`barLine: 31 days, ${names.join(' + ')}`);
    expect(chart).toHaveTextContent('PLN: 7 Gru / 2026 (07.12.2026), facility-F-1006');
    // The first day and the first of every month are labelled under the plot.
    expect(chart).toHaveTextContent('Okres: 7 Lis 2026, 1 Gru 2026');
    expect(within(section).getByRole('button', { name: 'Pobierz (.png)' })).toBeEnabled();

    // Only daily data is built; the other two are there, but cannot be chosen.
    const modes = within(section).getByRole('group', { name: 'Rodzaj danych' });
    expect(within(modes).getByRole('button', { name: /Dane dzienne/ })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    expect(within(modes).getByRole('button', { name: 'Dane miesięczne' })).toBeDisabled();
    expect(within(modes).getByRole('button', { name: 'Dane roczne' })).toBeDisabled();

    // The tiles sum up the days drawn, the part above the limit included.
    const facility = getFacilityPreviewDetails('1006')!.data;
    const days = buildFacilityUsageResponse(
      facility,
      new Date(2026, 10, 7),
      new Date(2026, 11, 7),
    ).days.map((day) => (day.usedMinor + day.exceededMinor) / 100);
    const tile = (name: string) => within(section).getByText(name).closest('div') as HTMLElement;
    expect(tile('Średnie wykorzystanie')).toHaveTextContent(
      kpi(days.reduce((sum, value) => sum + value, 0) / days.length),
    );
    expect(tile('Maksymalne wykorzystanie')).toHaveTextContent(kpi(Math.max(...days)));

    // "Show data" draws the chosen days only.
    const range = within(section).getByRole('group', { name: 'Zakres dat' });
    const show = within(range).getByRole('button', { name: 'Pokaż dane' });
    fireEvent.change(within(range).getByLabelText('Od'), { target: { value: '2026-12-01' } });
    expect(
      within(section).getByRole('figure', { name: chart.getAttribute('aria-label')! }),
    ).toHaveTextContent('barLine: 31 days');
    await user.click(show);
    expect(
      await within(section).findByText(/barLine: 7 days/, {}, { timeout: 3000 }),
    ).toBeInTheDocument();

    // A start after the end, or a day older than a year, cannot be shown.
    fireEvent.change(within(range).getByLabelText('Od'), { target: { value: '2026-12-07' } });
    fireEvent.change(within(range).getByLabelText('Do'), { target: { value: '2026-12-02' } });
    expect(show).toBeDisabled();
    expect(within(section).getByRole('alert')).toHaveTextContent('365');
    fireEvent.change(within(range).getByLabelText('Od'), { target: { value: '2025-12-01' } });
    fireEvent.change(within(range).getByLabelText('Do'), { target: { value: '2026-12-07' } });
    expect(show).toBeDisabled();
    fireEvent.change(within(range).getByLabelText('Od'), { target: { value: '2025-12-08' } });
    expect(show).toBeEnabled();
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
