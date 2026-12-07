import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import i18n from '@/i18n';
import type { MessageKey } from '@/i18n/messages/pl';
import type { ChartProps } from '@/ui/chart';
import { chooseDropdownOption } from '@/test/chooseDropdownOption';
import { renderWithProviders } from '@/test/renderWithProviders';
import { buildTrialData } from './chartsTrial.data';
import { ChartsTrialPage } from './ChartsTrialPage';

// jsdom has no canvas: each chart shows what it was given and its filter action.
vi.mock('@/ui/chart', () => {
  const ChartSummary = ({
    kind,
    categories,
    series,
    label,
    unit,
    columnTitles,
    filter,
  }: ChartProps) => (
    <figure aria-label={label}>
      <figcaption>
        {kind}: {categories.length} days, {series.map((item) => item.name).join(' + ')}
      </figcaption>
      <p>
        {unit}: {categories[0]?.replace('\n', ' / ')} ({columnTitles?.[0]})
      </p>
      {filter ? (
        <button type="button" onClick={filter.onOpen}>
          {filter.label}
        </button>
      ) : null}
    </figure>
  );
  return { EChartsChart: ChartSummary, PrimeChart: ChartSummary };
});

function chart(name: string, library: string) {
  return within(screen.getByRole('region', { name: library })).getByRole('figure', {
    name: `${name}, ${library}`,
  });
}

describe('buildTrialData', () => {
  it('returns the same days and amounts on every call, with use within the granted limit', () => {
    const lastDay = new Date(2026, 11, 6);
    const data = buildTrialData(lastDay, 31);
    expect(data).toEqual(buildTrialData(lastDay, 31));
    expect(data.days).toHaveLength(31);
    expect(data.days.at(-1)).toEqual(lastDay);
    data.values.used.forEach((used, index) => {
      expect(used + data.values.available[index]!).toBe(data.values.granted[index]);
      expect(data.values.exceeded[index]).toBeGreaterThanOrEqual(0);
    });
  });
});

describe('ChartsTrialPage', () => {
  it('draws the same charts with both libraries and follows the settings', async () => {
    const user = userEvent.setup();
    renderWithProviders(<ChartsTrialPage />);

    for (const library of ['Apache ECharts', 'PrimeReact Chart (Chart.js)']) {
      expect(
        within(screen.getByRole('region', { name: library })).getAllByRole('figure'),
      ).toHaveLength(4);
    }
    const first = chart(i18n.t('charts.trial.tile', { number: 1 }), 'Apache ECharts');
    expect(first).toHaveTextContent(
      `stackedBar: 31 days, ${i18n.t('charts.trial.series.used')} + ${i18n.t('charts.trial.series.available')} + ${i18n.t('charts.trial.series.exceeded')}`,
    );

    const input = (label: MessageKey) =>
      screen.getByLabelText(i18n.t(label), { selector: 'input' });
    await chooseDropdownOption(
      user,
      input('charts.trial.kind'),
      i18n.t('charts.trial.kind.barLine'),
    );
    await chooseDropdownOption(user, input('charts.trial.days'), '7');
    await chooseDropdownOption(user, input('charts.trial.charts'), '12');
    expect(chart(i18n.t('charts.trial.tile', { number: 12 }), 'Apache ECharts')).toHaveTextContent(
      `barLine: 7 days, ${i18n.t('charts.trial.series.used')} + ${i18n.t('charts.trial.series.available')} + ${i18n.t('charts.trial.series.granted')}`,
    );

    await chooseDropdownOption(user, input('charts.trial.library'), 'PrimeReact Chart (Chart.js)');
    expect(screen.queryByRole('region', { name: 'Apache ECharts' })).not.toBeInTheDocument();
    expect(
      within(screen.getByRole('region', { name: 'PrimeReact Chart (Chart.js)' })).getAllByRole(
        'figure',
      ),
    ).toHaveLength(12);
  });

  it('labels the days under the columns and above their values, in amounts of the contract', () => {
    renderWithProviders(<ChartsTrialPage />);
    const first = chart(i18n.t('charts.trial.tile', { number: 1 }), 'Apache ECharts');
    const lastDay = new Date();
    lastDay.setDate(lastDay.getDate() - 1);
    const day = new Date(lastDay.getFullYear(), lastDay.getMonth(), lastDay.getDate() - 30);
    const month = new Intl.DateTimeFormat(i18n.language, { month: 'long' }).format(day);
    const label = `${String(day.getDate()).padStart(2, '0')} ${month.charAt(0).toUpperCase()}${month.slice(1, 3)} / ${day.getFullYear()}`;
    expect(first).toHaveTextContent(
      `PLN: ${label} (${new Intl.DateTimeFormat(i18n.language, { day: '2-digit', month: '2-digit', year: 'numeric' }).format(day)})`,
    );
  });

  it('narrows one chart through its filter dialog and leaves the others as they were', async () => {
    const user = userEvent.setup();
    renderWithProviders(<ChartsTrialPage />);
    const second = () => chart(i18n.t('charts.trial.tile', { number: 2 }), 'Apache ECharts');

    await user.click(
      within(second()).getByRole('button', { name: i18n.t('charts.trial.filters') }),
    );
    const dialog = screen.getByRole('dialog');
    await user.click(
      within(dialog).getByRole('radio', { name: i18n.t('charts.trial.range.last', { count: 7 }) }),
    );
    expect(within(dialog).queryByRole('switch')).not.toBeInTheDocument();
    await user.click(within(dialog).getByRole('button', { name: i18n.t('charts.trial.apply') }));

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(second()).toHaveTextContent(
      `stackedBar: 7 days, ${i18n.t('charts.trial.series.used')} + ${i18n.t('charts.trial.series.available')} + ${i18n.t('charts.trial.series.exceeded')}`,
    );
    expect(screen.getByText(i18n.t('charts.trial.range.last', { count: 7 }))).toBeInTheDocument();
    expect(chart(i18n.t('charts.trial.tile', { number: 1 }), 'Apache ECharts')).toHaveTextContent(
      'stackedBar: 31 days',
    );
    expect(
      chart(i18n.t('charts.trial.tile', { number: 2 }), 'PrimeReact Chart (Chart.js)'),
    ).toHaveTextContent('stackedBar: 31 days');

    await user.click(
      within(second()).getByRole('button', { name: i18n.t('charts.trial.filters') }),
    );
    expect(
      within(screen.getByRole('dialog')).getByRole('radio', {
        name: i18n.t('charts.trial.range.last', { count: 7 }),
      }),
    ).toBeChecked();
    await user.click(screen.getByRole('button', { name: i18n.t('charts.trial.cancel') }));
    expect(second()).toHaveTextContent('stackedBar: 7 days');
  });
});
