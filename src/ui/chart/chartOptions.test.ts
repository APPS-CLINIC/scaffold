import { describe, expect, it, vi } from 'vitest';
import type { Chart } from 'chart.js';
import {
  buildChartJsConfig,
  filterIconBox,
  filterIconPlugin,
  hitsFilterIcon,
} from './chartJsConfig';
import { seriesLayout } from './chartModel';
import type { ChartKind, ChartPalette, ChartSeries } from './chartModel';
import { buildEChartsOption } from './echartsOption';

const palette: ChartPalette = {
  text: '#333333',
  muted: '#687280',
  gridLine: '#eef1f4',
  axisLine: '#e1e5ea',
  fontFamily: 'Arial',
};
const series: ChartSeries[] = [
  { id: 'used', name: 'Used', values: [1, 2, 3], color: '#111111' },
  { id: 'available', name: 'Available', values: [4, 5, 6], color: '#222222' },
  { id: 'granted', name: 'Granted', values: [7, 7, 7], color: '#333333' },
];
const categories = ['1 Dec', '2 Dec', '3 Dec'];
const formatValue = (value: number) => `${value} PLN`;

interface EChartsSeries {
  type: string;
  stack?: string;
  showSymbol?: boolean;
}

function echartsSeries(kind: ChartKind) {
  const option = buildEChartsOption({ kind, categories, series, formatValue }, palette, vi.fn());
  return option.series as EChartsSeries[];
}

describe('seriesLayout', () => {
  it('draws bars side by side, stacked, as lines, or stacked under a closing line', () => {
    const layouts = (kind: ChartKind) => [0, 1, 2].map((index) => seriesLayout(kind, index, 3));
    expect(layouts('bar')).toEqual(Array(3).fill({ type: 'bar', stacked: false }));
    expect(layouts('stackedBar')).toEqual(Array(3).fill({ type: 'bar', stacked: true }));
    expect(layouts('line')).toEqual(Array(3).fill({ type: 'line', stacked: false }));
    expect(layouts('barLine')).toEqual([
      { type: 'bar', stacked: true },
      { type: 'bar', stacked: true },
      { type: 'line', stacked: false },
    ]);
  });
});

describe('buildEChartsOption', () => {
  it('stacks bars only in the stacked kinds', () => {
    expect(echartsSeries('bar').map((item) => item.stack)).toEqual([
      undefined,
      undefined,
      undefined,
    ]);
    expect(echartsSeries('stackedBar').map((item) => item.stack)).toEqual([
      'total',
      'total',
      'total',
    ]);
    expect(echartsSeries('barLine').map((item) => [item.type, item.stack])).toEqual([
      ['bar', 'total'],
      ['bar', 'total'],
      ['line', undefined],
    ]);
  });

  it('formats the value axis and the tooltip with the given function', () => {
    const option = buildEChartsOption(
      { kind: 'bar', categories, series, formatValue },
      palette,
      vi.fn(),
    );
    const yAxis = option.yAxis as { axisLabel: { formatter: (value: number) => string } };
    const tooltip = option.tooltip as { valueFormatter: (value: unknown) => string };
    expect(yAxis.axisLabel.formatter(5)).toBe('5 PLN');
    expect(tooltip.valueFormatter(6)).toBe('6 PLN');
    expect(option.tooltip).toMatchObject({ trigger: 'axis', triggerOn: 'click' });
    expect(option.xAxis).toMatchObject({ type: 'category', data: categories });
  });

  it('hides line points once the columns get dense', () => {
    const dense = Array.from({ length: 32 }, (_, index) => String(index));
    const option = buildEChartsOption(
      { kind: 'line', categories: dense, series, formatValue },
      palette,
      vi.fn(),
    );
    expect((option.series as EChartsSeries[]).map((item) => item.showSymbol)).toEqual([
      false,
      false,
      false,
    ]);
    expect(echartsSeries('line').every((item) => item.showSymbol)).toBe(true);
  });

  it('shows the filter tool only with a label and calls back on its click', () => {
    const onFilter = vi.fn();
    const option = buildEChartsOption(
      { kind: 'bar', categories, series, formatValue, filterLabel: 'Filters' },
      palette,
      onFilter,
    );
    const toolbox = option.toolbox as {
      feature: { myFilter: { title: string; icon: string; onclick: () => void } };
    };
    expect(toolbox.feature.myFilter.title).toBe('Filters');
    expect(toolbox.feature.myFilter.icon).toMatch(/^path:\/\//);
    toolbox.feature.myFilter.onclick();
    expect(onFilter).toHaveBeenCalledTimes(1);

    const plain = buildEChartsOption(
      { kind: 'bar', categories, series, formatValue },
      palette,
      onFilter,
    );
    expect(plain.toolbox).toEqual({ show: false });
  });
});

describe('buildChartJsConfig', () => {
  const config = (kind: ChartKind, hasFilter = false) =>
    buildChartJsConfig({ kind, categories, series, formatValue, hasFilter }, palette);

  it('builds a line chart for lines and a bar chart with a line dataset for the mix', () => {
    expect(config('line').type).toBe('line');
    const mixed = config('barLine');
    expect(mixed.type).toBe('bar');
    expect(mixed.data.datasets.map((dataset) => [dataset.type, dataset.stack])).toEqual([
      ['bar', 'total'],
      ['bar', 'total'],
      ['line', undefined],
    ]);
    expect(mixed.data.labels).toEqual(categories);
  });

  it('stacks both axes only in the stacked kinds', () => {
    expect(config('bar').options.scales?.x?.stacked).toBe(false);
    expect(config('stackedBar').options.scales?.y?.stacked).toBe(true);
    expect(config('barLine').options.scales?.y?.stacked).toBe(true);
  });

  it('shows the tooltip after a click and hides it when the pointer leaves', () => {
    expect(config('bar').options.events).toEqual(['click', 'mouseout']);
  });

  it('leaves room above the plot for the filter icon', () => {
    expect(config('bar', true).options.layout?.padding).toMatchObject({ top: 32 });
    expect(config('bar').options.layout?.padding).toMatchObject({ top: 8 });
  });
});

describe('filterIconPlugin', () => {
  // jsdom lays nothing out, so canvas coordinates equal client coordinates.
  function chartOfWidth(width: number) {
    return { width, canvas: document.createElement('canvas') } as unknown as Chart<'bar' | 'line'>;
  }
  function click(
    plugin: ReturnType<typeof filterIconPlugin>,
    chart: Chart<'bar' | 'line'>,
    x: number,
    y: number,
  ) {
    const args = {
      event: { type: 'click', x, y },
      replay: false,
      cancelable: false,
      inChartArea: false,
    };
    (plugin.afterEvent as (...args: unknown[]) => void)(chart, args, {});
  }
  function moveTo(chart: Chart<'bar' | 'line'>, x: number, y: number) {
    chart.canvas.dispatchEvent(new MouseEvent('mousemove', { clientX: x, clientY: y }));
  }

  it('opens the filters on a click on the icon only and points at it', () => {
    const onOpen = vi.fn();
    const plugin = filterIconPlugin(() => ({ onOpen, color: '#000000' }));
    const chart = chartOfWidth(400);
    const box = filterIconBox(400);
    (plugin.afterInit as (...args: unknown[]) => void)(chart, {}, {});

    click(plugin, chart, box.x - 1, box.y + 1);
    expect(onOpen).not.toHaveBeenCalled();
    moveTo(chart, box.x + 2, box.y + 2);
    expect(chart.canvas.style.cursor).toBe('pointer');
    moveTo(chart, box.x - 2, box.y + 2);
    expect(chart.canvas.style.cursor).toBe('');
    click(plugin, chart, box.x + 2, box.y + 2);
    expect(onOpen).toHaveBeenCalledTimes(1);
    expect(hitsFilterIcon(400, box.x + box.size, box.y + box.size)).toBe(true);

    (plugin.beforeDestroy as (...args: unknown[]) => void)(chart, {}, {});
    moveTo(chart, box.x + 2, box.y + 2);
    expect(chart.canvas.style.cursor).toBe('');
  });

  it('ignores the pointer while the chart has no filter', () => {
    const plugin = filterIconPlugin(() => ({ onOpen: undefined, color: '#000000' }));
    const chart = chartOfWidth(400);
    const box = filterIconBox(400);
    (plugin.afterInit as (...args: unknown[]) => void)(chart, {}, {});
    moveTo(chart, box.x + 2, box.y + 2);
    expect(chart.canvas.style.cursor).toBe('');
  });
});
