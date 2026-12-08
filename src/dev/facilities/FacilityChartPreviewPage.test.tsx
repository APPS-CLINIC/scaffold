import { screen, within } from '@testing-library/react';
import { Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import i18n from '@/i18n';
import type { ChartProps } from '@/ui/chart';
import { renderWithProviders } from '@/test/renderWithProviders';
import { FacilityChartPreviewPage } from './FacilityChartPreviewPage';
import { FACILITIES_PREVIEW_PATH, facilityChartPath } from './facilitiesPreview.path';
import { getFacilityPreviewDetail } from './facilitiesPreview.service';
import { FACILITY_USAGE_DAYS, buildFacilityUsage } from './facilityUsage.fixture';

// jsdom has no canvas: the chart shows what it was given.
vi.mock('@/ui/chart', () => ({
  EChartsChart: ({ kind, categories, series, label, unit, columnTitles }: ChartProps) => (
    <figure aria-label={label}>
      <figcaption>
        {kind}: {categories.length} days, {series.map((item) => item.name).join(' + ')}
      </figcaption>
      <p>
        {unit}: {categories.at(-1)?.replace('\n', ' / ')} ({columnTitles?.at(-1)})
      </p>
    </figure>
  ),
}));

beforeEach(async () => {
  await i18n.changeLanguage('pl');
});

function renderChart(path: string) {
  return renderWithProviders(
    <Routes>
      <Route
        path={FACILITIES_PREVIEW_PATH + '/:facilityId/chart'}
        element={<FacilityChartPreviewPage />}
      />
    </Routes>,
    { initialEntries: [path] },
  );
}

describe('buildFacilityUsage', () => {
  it('returns the same year of days for a facility, with use within the granted limit', () => {
    const facility = getFacilityPreviewDetail('1006')!.data;
    const lastDay = new Date(2026, 11, 7);
    const usage = buildFacilityUsage(facility, lastDay);
    expect(usage).toEqual(buildFacilityUsage(facility, lastDay));
    expect(usage.days).toHaveLength(FACILITY_USAGE_DAYS);
    expect(usage.days.at(-1)).toEqual(lastDay);
    expect(usage.granted.at(-1)).toBe(facility.amounts.original.grantedMinor / 100);
    usage.used.forEach((used, index) => {
      expect(used + usage.available[index]!).toBe(usage.granted[index]);
      expect(usage.exceeded[index]).toBeGreaterThanOrEqual(0);
    });
    expect(usage.exceeded.some((value) => value > 0)).toBe(true);
  });
});

describe('FacilityChartPreviewPage', () => {
  it('draws the facility limit up to yesterday, with the granted line first', () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date(2026, 11, 8, 10));
    try {
      renderChart(facilityChartPath('1006') + '?q=Target');
    } finally {
      vi.useRealTimers();
    }

    expect(screen.getByRole('heading', { level: 1, name: 'Facility F-1006' })).toBeInTheDocument();
    const section = screen.getByRole('region', { name: i18n.t('facilities.chart.title') });
    const chart = within(section).getByRole('figure', {
      name: i18n.t('facilities.chart.label', { number: 'F-1006' }),
    });
    const names = (['granted', 'used', 'available', 'exceeded'] as const).map((id) =>
      i18n.t(`facilities.chart.series.${id}`),
    );
    expect(chart).toHaveTextContent(`barLine: ${FACILITY_USAGE_DAYS} days, ${names.join(' + ')}`);
    expect(chart).toHaveTextContent('PLN: 07 Gru / 2026 (07.12.2026)');
    expect(screen.getByRole('link', { name: i18n.t('facilities.chart.back') })).toHaveAttribute(
      'href',
      FACILITIES_PREVIEW_PATH + '?q=Target',
    );
  });

  it('draws no chart for an unknown facility', () => {
    renderChart(facilityChartPath('missing'));
    expect(
      screen.getByRole('heading', { level: 1, name: i18n.t('facilities.noResults') }),
    ).toBeInTheDocument();
    expect(screen.queryByRole('figure')).not.toBeInTheDocument();
  });
});
