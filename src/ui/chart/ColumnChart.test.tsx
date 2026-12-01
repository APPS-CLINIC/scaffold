import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { use as registerChartParts } from 'echarts/core';
import { SVGRenderer } from 'echarts/renderers';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ColumnChart } from './ColumnChart';
import type { ColumnChartProps } from './ColumnChart';

// jsdom has no canvas; the SVG renderer draws the same chart into the DOM.
registerChartParts([SVGRenderer]);

const days = Array.from({ length: 90 }, (_, index) => `${String(index + 1)} day`);
const formatValue = (value: number) => String(value);

function renderChart(props: Partial<ColumnChartProps> = {}) {
  const onSelectedIndexChange = vi.fn();
  const view = render(
    <ColumnChart
      categories={days}
      series={[
        {
          id: 'used',
          name: 'Used',
          kind: 'bar',
          color: '#3b3bc4',
          stack: 'usage',
          values: days.map(() => 5),
          visible: true,
        },
        {
          id: 'limit',
          name: 'Limit',
          kind: 'line',
          color: '#3d8fd6',
          values: days.map(() => 10),
          visible: true,
        },
      ]}
      formatValue={formatValue}
      selectedIndex={null}
      onSelectedIndexChange={onSelectedIndexChange}
      label="Usage by day"
      description="Arrow keys choose a day."
      renderer="svg"
      {...props}
    />,
  );
  return { ...view, onSelectedIndexChange };
}

beforeEach(() => {
  // jsdom has no layout; the chart reads its width from the host element.
  vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(800);
  // jsdom reports every text measurement as a missing canvas feature.
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
});

describe('ColumnChart', () => {
  it('draws into a focusable, named group', () => {
    const { container } = renderChart();
    const chart = screen.getByRole('group', { name: 'Usage by day' });
    expect(chart).toHaveAttribute('tabindex', '0');
    expect(chart).toHaveAccessibleDescription('Arrow keys choose a day.');
    expect(container.querySelector('svg')).not.toBeNull();
  });

  it('selects the column under a click anywhere in its height', () => {
    const { container, onSelectedIndexChange } = renderChart();
    const surface = container.querySelector('svg')?.parentElement;
    if (!surface) throw new Error('The chart has no drawing surface.');
    // The first visible column starts at the left of the plot; its top is empty space.
    for (const type of ['mousedown', 'mouseup', 'click']) {
      surface.dispatchEvent(new MouseEvent(type, { bubbles: true, clientX: 30, clientY: 60 }));
    }
    expect(onSelectedIndexChange).toHaveBeenCalledWith(0);
  });

  it('selects columns from the keyboard and clears with Escape', async () => {
    const user = userEvent.setup();
    const first = renderChart();
    await user.click(screen.getByRole('group', { name: 'Usage by day' }));
    first.onSelectedIndexChange.mockClear();
    await user.keyboard('{ArrowRight}');
    expect(first.onSelectedIndexChange).toHaveBeenLastCalledWith(0);
    first.unmount();

    const second = renderChart({ selectedIndex: 5 });
    screen.getByRole('group', { name: 'Usage by day' }).focus();
    await user.keyboard('{ArrowLeft}');
    expect(second.onSelectedIndexChange).toHaveBeenLastCalledWith(4);
    await user.keyboard('{End}');
    expect(second.onSelectedIndexChange).toHaveBeenLastCalledWith(89);
    await user.keyboard('{Escape}');
    expect(second.onSelectedIndexChange).toHaveBeenLastCalledWith(null);
  });

  it('shows the callout above a selected column inside the window', () => {
    const { rerender } = renderChart({
      selectedIndex: 3,
      renderSelection: (index) => <p>Details of {days[index]}</p>,
    });
    expect(screen.getByText('Details of 4 day')).toBeInTheDocument();

    rerender(
      <ColumnChart
        categories={days}
        series={[]}
        formatValue={formatValue}
        selectedIndex={3}
        onSelectedIndexChange={vi.fn()}
        renderSelection={(index) => <p>Details of {days[index]}</p>}
        label="Usage by day"
        renderer="svg"
      />,
    );
    expect(screen.queryByText('Details of 4 day')).not.toBeInTheDocument();
  });

  it('gives the focus back to the chart when the callout closes with the focus in it', () => {
    const props: Omit<ColumnChartProps, 'selectedIndex'> = {
      categories: days,
      series: [],
      formatValue,
      onSelectedIndexChange: vi.fn(),
      renderSelection: () => <button type="button">Close</button>,
      label: 'Usage by day',
      renderer: 'svg',
    };
    const series: ColumnChartProps['series'] = [
      {
        id: 'used',
        name: 'Used',
        kind: 'bar',
        color: '#3b3bc4',
        values: days.map(() => 5),
        visible: true,
      },
    ];
    const { rerender } = render(<ColumnChart {...props} series={series} selectedIndex={3} />);
    screen.getByRole('button', { name: 'Close' }).focus();

    rerender(<ColumnChart {...props} series={series} selectedIndex={null} />);

    expect(screen.getByRole('group', { name: 'Usage by day' })).toHaveFocus();
  });

  it('hides the callout while its column is scrolled out of the window', () => {
    renderChart({
      selectedIndex: 75,
      renderSelection: (index) => <p>Details of {days[index]}</p>,
    });
    expect(screen.queryByText('Details of 76 day')).not.toBeInTheDocument();
  });
});
