import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type * as EChartsCore from 'echarts/core';
import type { ChartProps, ChartSeries } from './chartModel';

const echarts = vi.hoisted(() => ({
  setOption: vi.fn(),
  resize: vi.fn(),
  dispose: vi.fn(),
}));
const prime = vi.hoisted(() => ({ props: [] as Record<string, unknown>[] }));

vi.mock('echarts/core', async (importOriginal) => ({
  ...(await importOriginal<typeof EChartsCore>()),
  init: vi.fn(() => echarts),
}));
// jsdom has no canvas: the component's props are what the library receives.
vi.mock('primereact/chart', () => ({
  Chart: (props: Record<string, unknown>) => {
    prime.props.push(props);
    const pt = props.pt as { canvas: { 'aria-label': string } };
    return <canvas role="img" aria-label={pt.canvas['aria-label']} />;
  },
}));

const { EChartsChart } = await import('./EChartsChart');
const { PrimeChart } = await import('./PrimeChart');

const series: ChartSeries[] = [{ id: 'used', name: 'Used', values: [1, 2], color: '#111111' }];
const categories = ['1 Dec', '2 Dec'];
const formatValue = (value: number) => String(value);

function props(overrides: Partial<ChartProps> = {}): ChartProps {
  return {
    kind: 'bar',
    categories,
    series,
    label: 'Chart 1',
    height: 240,
    formatValue,
    ...overrides,
  };
}

beforeEach(() => {
  prime.props.length = 0;
});

describe('EChartsChart', () => {
  it('draws the series, redraws on new data and disposes the chart when it leaves', () => {
    const { rerender, unmount } = render(<EChartsChart {...props()} />);
    expect(screen.getByRole('img', { name: 'Chart 1' })).toHaveStyle({ height: '240px' });
    expect(echarts.setOption).toHaveBeenLastCalledWith(
      expect.objectContaining({
        series: [expect.objectContaining({ id: 'used', type: 'bar', data: [1, 2] })],
      }),
      { notMerge: true },
    );

    const calls = echarts.setOption.mock.calls.length;
    rerender(<EChartsChart {...props()} label="Chart 1" />);
    expect(echarts.setOption).toHaveBeenCalledTimes(calls);
    rerender(<EChartsChart {...props({ kind: 'line' })} />);
    expect(echarts.setOption).toHaveBeenCalledTimes(calls + 1);

    unmount();
    expect(echarts.dispose).toHaveBeenCalled();
  });

  it('calls the latest filter handler from the toolbox', () => {
    const first = vi.fn();
    const latest = vi.fn();
    const { rerender } = render(
      <EChartsChart {...props({ filter: { label: 'Filters', onOpen: first } })} />,
    );
    rerender(<EChartsChart {...props({ filter: { label: 'Filters', onOpen: latest } })} />);
    const option = echarts.setOption.mock.lastCall?.[0] as {
      toolbox: { feature: { myFilter: { onclick: () => void } } };
    };
    option.toolbox.feature.myFilter.onclick();
    expect(latest).toHaveBeenCalledTimes(1);
    expect(first).not.toHaveBeenCalled();
  });
});

describe('PrimeChart', () => {
  it('hands Chart.js settings, the accessible name and the height to the PrimeReact chart', () => {
    render(<PrimeChart {...props({ kind: 'stackedBar' })} />);
    expect(screen.getByRole('img', { name: 'Chart 1' })).toBeInTheDocument();
    const last = prime.props.at(-1)!;
    expect(last.type).toBe('bar');
    expect(screen.getByRole('img', { name: 'Chart 1' }).parentElement).toHaveStyle({
      height: '240px',
    });
    expect(last.data).toMatchObject({
      labels: ['1 Dec', '2 Dec'],
      datasets: [expect.objectContaining({ label: 'Used', data: [1, 2], stack: 'total' })],
    });
  });

  it('keeps its settings and plugin while the data stay the same', () => {
    const { rerender } = render(<PrimeChart {...props()} />);
    const first = prime.props.at(-1)!;
    rerender(<PrimeChart {...props()} />);
    const second = prime.props.at(-1)!;
    expect(second.data).toBe(first.data);
    expect(second.options).toBe(first.options);
    expect(second.plugins).toBe(first.plugins);
  });
});
