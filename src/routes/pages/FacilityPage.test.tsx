import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Route, Routes, useLocation } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import i18n from '@/i18n';
import type { ChartProps } from '@/ui/chart';
import { renderWithProviders } from '@/test/renderWithProviders';
import { getFacilityPreviewDetails } from '@/dev/facilities/facilitiesPreview.service';
import { buildFacilityUsageResponse } from '@/dev/facilities/facilityUsage.fixture';
import * as simulatedApi from '@/dev/api/simulatedApi';
import { FACILITY_PATH, facilityPath } from '@/features/facilities/facilityPath';
import { FacilityPage } from './FacilityPage';

// jsdom has no canvas: the chart shows what it was given.
vi.mock('@/ui/chart', () => ({
  EChartsChart: ({
    kind,
    categories,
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
    </figure>
  ),
}));

beforeEach(async () => {
  await i18n.changeLanguage('pl');
});

function LocationProbe() {
  const location = useLocation();
  return <output aria-label="URL">{location.pathname}</output>;
}

function renderFacility(path: string) {
  return renderWithProviders(
    <>
      <Routes>
        <Route path={FACILITY_PATH + '/:facilityId/*'} element={<FacilityPage />} />
      </Routes>
      <LocationProbe />
    </>,
    { initialEntries: [path] },
  );
}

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
  });
});

describe('FacilityPage', () => {
  it('opens on the details tab, under the facility card', async () => {
    renderFacility(facilityPath('1006'));

    expect(screen.getByRole('status', { name: 'URL' })).toHaveTextContent(
      facilityPath('1006', 'details'),
    );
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

  it('draws the facility limit up to yesterday on the chart tab, kept in the URL', async () => {
    const user = userEvent.setup();
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date(2026, 11, 8, 10));
    try {
      renderFacility(facilityPath('1006', 'details'));
      await user.click(await within(await findTabs()).findByRole('button', { name: 'Wykres' }));
    } finally {
      vi.useRealTimers();
    }

    expect(screen.getByRole('status', { name: 'URL' })).toHaveTextContent(
      facilityPath('1006', 'chart'),
    );
    const section = screen.getByRole('region', { name: i18n.t('facilities.chart.title') });
    const chart = await within(section).findByRole('figure', {
      name: i18n.t('facilities.chart.label', { number: 'F-1006' }),
    });
    expect(within(section).getByRole('heading', { level: 4, name: 'F-1006' })).toBeInTheDocument();
    const names = (['granted', 'used', 'available', 'exceeded'] as const).map((id) =>
      i18n.t(`facilities.chart.series.${id}`),
    );
    expect(chart).toHaveTextContent(`barLine: 365 days, ${names.join(' + ')}`);
    expect(chart).toHaveTextContent('PLN: 07 Gru / 2026 (07.12.2026), facility-F-1006');
  });

  it('says so for an unknown facility and shows no tabs', async () => {
    renderFacility(facilityPath('missing'));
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
    renderFacility(facilityPath('1006', 'details'));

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
