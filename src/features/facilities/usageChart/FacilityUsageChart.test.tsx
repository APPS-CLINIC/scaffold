import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import i18n from '@/i18n';
import { FacilityUsageChart } from './FacilityUsageChart';
import type { FacilityUsageDay } from './facilityUsage';

vi.mock('@/ui/chart', () => import('@/test/columnChartDouble'));

const t = i18n.getFixedT('pl');
const seriesLabel = (key: 'granted' | 'utilized' | 'available' | 'exceeded') =>
  t(`facilities.usageChart.series.${key}`);

const days: FacilityUsageDay[] = [
  { date: '2024-03-03', grantedMinor: 100_000, utilizedMinor: 60_000 },
  { date: '2024-03-04', grantedMinor: 100_000, utilizedMinor: 10_100_000 },
];

function renderChart(props: Partial<Parameters<typeof FacilityUsageChart>[0]> = {}) {
  return render(
    <FacilityUsageChart days={days} currency="PLN" facilityNumber="F-1001" {...props} />,
  );
}

const callout = () => screen.getByRole('dialog', { name: '04.03.2024' });

describe('FacilityUsageChart', () => {
  it('lists the four series as ticked checkboxes beside the legend', () => {
    renderChart();
    const legend = screen.getByRole('group', { name: t('facilities.usageChart.show') });
    expect(
      within(legend)
        .getAllByRole('checkbox')
        .map((box) => box.closest('label')?.textContent),
    ).toEqual([
      seriesLabel('granted'),
      seriesLabel('utilized'),
      seriesLabel('available'),
      seriesLabel('exceeded'),
    ]);
    expect(within(legend).getAllByRole('checkbox')).toSatisfy((boxes: HTMLInputElement[]) =>
      boxes.every((box) => box.checked),
    );
  });

  it('labels the columns by day and the value axis by currency', () => {
    renderChart();
    const chart = screen.getByRole('group', {
      name: t('facilities.usageChart.label', { number: 'F-1001' }),
    });
    expect(
      within(chart)
        .getAllByRole('button')
        .map((column) => column.textContent),
    ).toEqual(['03 Mar 2024', '04 Mar 2024']);
    expect(chart).toHaveAttribute('data-value-axis', 'PLN');
  });

  it('opens one callout on a column with every ticked series and closes it with x', async () => {
    const user = userEvent.setup();
    renderChart();
    await user.click(screen.getByRole('button', { name: '04 Mar 2024' }));

    const rows = within(callout())
      .getAllByRole('term')
      .map((term) => term.textContent);
    expect(rows).toEqual([
      seriesLabel('granted'),
      seriesLabel('utilized'),
      seriesLabel('available'),
      seriesLabel('exceeded'),
    ]);
    expect(
      within(callout())
        .getAllByRole('definition')
        .map((value) => value.textContent),
    ).toEqual(['1 000,00 PLN', '101 000,00 PLN', '0,00 PLN', '100 000,00 PLN']);

    await user.click(screen.getByRole('button', { name: '03 Mar 2024' }));
    expect(screen.getAllByRole('dialog')).toHaveLength(1);
    expect(screen.getByRole('dialog', { name: '03.03.2024' })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: t('facilities.usageChart.close') }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('shows only the ticked series on the chart and in the callout', async () => {
    const user = userEvent.setup();
    renderChart();
    await user.click(screen.getByRole('checkbox', { name: seriesLabel('utilized') }));
    await user.click(screen.getByRole('checkbox', { name: seriesLabel('exceeded') }));

    const drawn = within(screen.getByRole('list', { name: 'Chart series' }))
      .getAllByRole('listitem')
      .map((item) => [item.textContent, item.dataset.visible]);
    expect(drawn).toEqual([
      [seriesLabel('granted'), 'true'],
      [seriesLabel('utilized'), 'false'],
      [seriesLabel('available'), 'true'],
      [seriesLabel('exceeded'), 'false'],
    ]);

    await user.click(screen.getByRole('button', { name: '04 Mar 2024' }));
    expect(
      within(callout())
        .getAllByRole('term')
        .map((term) => term.textContent),
    ).toEqual([seriesLabel('granted'), seriesLabel('available')]);
  });

  it('shows only the grid and no callout with nothing ticked', async () => {
    const user = userEvent.setup();
    renderChart({ defaultVisible: [] });
    await user.click(screen.getByRole('button', { name: '04 Mar 2024' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.getAllByRole('checkbox')).toSatisfy((boxes: HTMLInputElement[]) =>
      boxes.every((box) => !box.checked),
    );
  });

  it('downloads the picture named after the facility and its days', async () => {
    const user = userEvent.setup();
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
    renderChart({ facilityNumber: 'F 10/01' });
    await user.click(screen.getByRole('button', { name: t('facilities.usageChart.downloadPng') }));

    expect(click).toHaveBeenCalledTimes(1);
    const anchor = click.mock.contexts[0] as HTMLAnchorElement;
    expect(anchor.download).toBe('facility-F-10-01-2024-03-03-2024-03-04.png');
    expect(anchor.href).toBe(`data:image/png;base64,${encodeURIComponent('Facility F 10/01')}`);
  });

  it('says there is no data instead of an empty chart', () => {
    renderChart({ days: [] });
    expect(screen.getByText(t('common.empty'))).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: t('facilities.usageChart.downloadPng') }),
    ).toBeDisabled();
  });
});
