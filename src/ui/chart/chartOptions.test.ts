import { describe, expect, it, vi } from 'vitest';
import type { Chart } from 'chart.js';
import {
  buildChartJsConfig,
  chartClicksPlugin,
  filterIconBox,
  hitsFilterIcon,
} from './chartJsConfig';
import type { ChartClicks } from './chartJsConfig';
import { columnTop, seriesLayout } from './chartModel';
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
  id: string;
  type: string;
  color: string;
  stack?: string;
  showSymbol?: boolean;
}

function echartsSeries(kind: ChartKind, drawn: readonly ChartSeries[] = series) {
  const option = buildEChartsOption(
    { kind, categories, series: drawn, formatValue },
    palette,
    vi.fn(),
  );
  return option.series as EChartsSeries[];
}

function hide(...ids: string[]): ChartSeries[] {
  return series.map((item) => ({ ...item, hidden: ids.includes(item.id) }));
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

describe('columnTop', () => {
  it('is the top of the stack or the highest point that is drawn', () => {
    expect(columnTop('stackedBar', series, 0)).toBe(1 + 4 + 7);
    expect(columnTop('barLine', series, 0)).toBe(7);
    expect(columnTop('barLine', series, 2)).toBe(3 + 6);
    expect(columnTop('bar', series, 1)).toBe(7);
  });

  it('counts a hidden bar under the visible ones and leaves out what is hidden', () => {
    expect(columnTop('stackedBar', hide('used'), 0)).toBe(1 + 4 + 7);
    expect(columnTop('stackedBar', hide('granted'), 0)).toBe(1 + 4);
    expect(columnTop('barLine', hide('granted'), 0)).toBe(1 + 4);
    expect(columnTop('line', hide('used', 'available', 'granted'), 0)).toBeNull();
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

  it('formats the value axis and leaves the values of a column and the legend to the page', () => {
    const option = buildEChartsOption(
      { kind: 'bar', categories, series, formatValue },
      palette,
      vi.fn(),
    );
    const yAxis = option.yAxis as { axisLabel: { formatter: (value: number) => string } };
    expect(yAxis.axisLabel.formatter(5)).toBe('5 PLN');
    expect(option.xAxis).toMatchObject({ type: 'category', data: categories });
    expect(option.tooltip).toBeUndefined();
    expect(option.legend).toBeUndefined();
  });

  it('keeps a hidden bar in its stack unpainted and leaves out other hidden series', () => {
    const drawn = echartsSeries('barLine', hide('used', 'granted'));
    expect(drawn.map((item) => [item.id, item.color])).toEqual([
      ['used', 'transparent'],
      ['available', '#222222'],
    ]);
    expect(echartsSeries('bar', hide('used')).map((item) => item.id)).toEqual([
      'available',
      'granted',
    ]);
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

  it('shows sixty columns at a time from the first one in view, with a scroll bar under them', () => {
    const days = (count: number) => Array.from({ length: count }, (_, index) => String(index));
    const option = (count: number, first?: number) =>
      buildEChartsOption(
        { kind: 'stackedBar', categories: days(count), series, formatValue, first },
        palette,
        vi.fn(),
      );
    expect(option(60).dataZoom).toEqual([]);
    expect(option(60).grid).toMatchObject({ bottom: 8, outerBounds: { bottom: 0 } });

    expect(option(90).dataZoom).toEqual([
      expect.objectContaining({ type: 'slider', startValue: 0, endValue: 59, zoomLock: true }),
    ]);
    expect(option(90).grid).toMatchObject({ bottom: 24, outerBounds: { bottom: 16 } });
    expect(option(90, 12).dataZoom).toEqual([
      expect.objectContaining({ startValue: 12, endValue: 71 }),
    ]);
    // A full window stays in view.
    expect(option(90, 50).dataZoom).toEqual([
      expect.objectContaining({ startValue: 30, endValue: 89 }),
    ]);
  });

  it('offers a tool to show all the columns or a window of them when they do not fit', () => {
    const onToggleView = vi.fn();
    const option = (count: number, showAll = false) =>
      buildEChartsOption(
        {
          kind: 'bar',
          categories: Array.from({ length: count }, (_, index) => String(index)),
          series,
          formatValue,
          showAll,
          viewLabel: 'Show all',
        },
        palette,
        vi.fn(),
        onToggleView,
      );
    expect(option(60).toolbox).toEqual({ show: false });

    const tool = (count: number, showAll = false) =>
      (option(count, showAll).toolbox as { feature: { myView: { title: string; icon: string } } })
        .feature.myView;
    expect(tool(61).title).toBe('Show all');
    expect(tool(61, true).icon).not.toBe(tool(61).icon);
    (tool(61) as unknown as { onclick: () => void }).onclick();
    expect(onToggleView).toHaveBeenCalledTimes(1);

    expect(option(90, true).dataZoom).toEqual([]);
    expect(option(90, true).grid).toMatchObject({ top: 40, bottom: 8 });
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

  it('reacts to clicks only and leaves the values of a column and the legend to the page', () => {
    const { options } = config('bar');
    expect(options.events).toEqual(['click']);
    expect(options.plugins?.tooltip?.enabled).toBe(false);
    expect(options.plugins?.legend?.display).toBe(false);
  });

  it('keeps a hidden bar in its stack unpainted and hides other hidden series', () => {
    const datasets = (kind: ChartKind) =>
      buildChartJsConfig(
        { kind, categories, series: hide('used', 'granted'), formatValue, hasFilter: false },
        palette,
      ).data.datasets.map((dataset) => [dataset.label, dataset.backgroundColor, dataset.hidden]);
    expect(datasets('barLine')).toEqual([
      ['Used', 'transparent', undefined],
      ['Available', '#222222', undefined],
      ['Granted', 'transparent', true],
    ]);
    expect(datasets('bar')).toEqual([
      ['Used', 'transparent', true],
      ['Available', '#222222', undefined],
      ['Granted', 'transparent', true],
    ]);
  });

  it('breaks a column label into lines', () => {
    const ticks = config('bar').options.scales?.x?.ticks as {
      callback: (this: { getLabelForValue: (value: number) => string }, value: number) => unknown;
    };
    const scale = { getLabelForValue: () => '01 Dec\n2026' };
    expect(ticks.callback.call(scale, 0)).toEqual(['01 Dec', '2026']);
  });

  it('leaves room above the plot for the filter icon', () => {
    expect(config('bar', true).options.layout?.padding).toMatchObject({ top: 32 });
    expect(config('bar').options.layout?.padding).toMatchObject({ top: 8 });
  });
});

describe('chartClicksPlugin', () => {
  const area = { left: 40, right: 340, top: 30, bottom: 230, width: 300 };
  // jsdom lays nothing out, so canvas coordinates equal client coordinates. Three columns of
  // 100 pixels each, and 20 pixels for every unit of value. Each column has two bars 30 pixels
  // wide side by side, a hidden bar, an unpainted bar and a line.
  const datasets = [
    { type: 'bar', backgroundColor: '#111111', offset: -20, visible: true },
    { type: 'bar', backgroundColor: '#222222', offset: 20, visible: true },
    { type: 'bar', backgroundColor: '#333333', offset: 60, visible: false },
    { type: 'bar', backgroundColor: 'transparent', offset: -60, visible: true },
    { type: 'line', backgroundColor: '#444444', offset: 0, visible: true },
  ];
  function chartOfWidth(width: number, drawn = datasets) {
    return {
      width,
      canvas: document.createElement('canvas'),
      chartArea: area,
      data: { labels: categories, datasets: drawn },
      isDatasetVisible: (position: number) => drawn[position]!.visible,
      getDatasetMeta: (position: number) => ({
        data: categories.map((_, index) => ({
          getProps: () => ({
            x: area.left + 50 + index * 100 + drawn[position]!.offset,
            width: 30,
          }),
        })),
      }),
      scales: {
        x: {
          getValueForPixel: (x: number) => (x - area.left - 50) / 100,
          getPixelForValue: (index: number) => area.left + 50 + index * 100,
        },
        y: { getPixelForValue: (value: number) => area.bottom - value * 20 },
      },
    } as unknown as Chart<'bar' | 'line'>;
  }
  function clicks(overrides: Partial<ChartClicks> = {}): ChartClicks {
    return {
      onOpen: vi.fn(),
      color: '#000000',
      topOf: (index) => (index === 2 ? null : index + 5),
      onColumn: vi.fn(),
      ...overrides,
    };
  }
  function send(
    plugin: ReturnType<typeof chartClicksPlugin>,
    chart: Chart<'bar' | 'line'>,
    x: number,
    y: number,
    type = 'click',
  ) {
    const args = { event: { type, x, y }, replay: false, cancelable: false, inChartArea: false };
    (plugin.afterEvent as (...args: unknown[]) => void)(chart, args, {});
  }
  function moveTo(chart: Chart<'bar' | 'line'>, x: number, y: number) {
    chart.canvas.dispatchEvent(new MouseEvent('mousemove', { clientX: x, clientY: y }));
  }

  it('opens the filters on a click on the icon only and points at it', () => {
    const current = clicks();
    const plugin = chartClicksPlugin(() => current);
    const chart = chartOfWidth(400);
    const box = filterIconBox(400);
    (plugin.afterInit as (...args: unknown[]) => void)(chart, {}, {});

    send(plugin, chart, box.x - 1, box.y + 1);
    expect(current.onOpen).not.toHaveBeenCalled();
    moveTo(chart, box.x + 2, box.y + 2);
    expect(chart.canvas.style.cursor).toBe('pointer');
    moveTo(chart, box.x - 2, box.y + 2);
    expect(chart.canvas.style.cursor).toBe('');
    send(plugin, chart, box.x + 2, box.y + 2);
    expect(current.onOpen).toHaveBeenCalledTimes(1);
    expect(current.onColumn).not.toHaveBeenCalled();
    expect(hitsFilterIcon(400, box.x + box.size, box.y + box.size)).toBe(true);

    (plugin.beforeDestroy as (...args: unknown[]) => void)(chart, {}, {});
    moveTo(chart, box.x + 2, box.y + 2);
    expect(chart.canvas.style.cursor).toBe('');
  });

  it('ignores the pointer over the icon while the chart has no filter', () => {
    const plugin = chartClicksPlugin(() => clicks({ onOpen: undefined }));
    const chart = chartOfWidth(400);
    const box = filterIconBox(400);
    (plugin.afterInit as (...args: unknown[]) => void)(chart, {}, {});
    moveTo(chart, box.x + 2, box.y + 2);
    expect(chart.canvas.style.cursor).toBe('');
  });

  it('reports the clicked column anywhere in its height, with its place on the canvas', () => {
    const current = clicks();
    const plugin = chartClicksPlugin(() => current);
    const chart = chartOfWidth(400);

    send(plugin, chart, 180, area.top + 1);
    expect(current.onColumn).toHaveBeenLastCalledWith({
      index: 1,
      x: 190,
      left: 190 - 20 - 15,
      right: 190 + 20 + 15,
      top: area.bottom - 6 * 20,
      bottom: area.bottom,
    });
    send(plugin, chart, area.left + 1, area.bottom - 1);
    expect(current.onColumn).toHaveBeenLastCalledWith(expect.objectContaining({ index: 0 }));
    expect(current.onColumn).toHaveBeenCalledTimes(2);
  });

  it('gives a column of points only a slim place', () => {
    const current = clicks();
    const plugin = chartClicksPlugin(() => current);
    send(plugin, chartOfWidth(400, datasets.slice(2)), 180, 100);
    expect(current.onColumn).toHaveBeenLastCalledWith(
      expect.objectContaining({ x: 190, left: 186, right: 194 }),
    );
  });

  it('ignores clicks outside the plot, on an empty column and other events', () => {
    const current = clicks();
    const plugin = chartClicksPlugin(() => current);
    const chart = chartOfWidth(400);

    send(plugin, chart, area.left - 1, 100);
    send(plugin, chart, 180, area.bottom + 5);
    send(plugin, chart, 300, 100);
    send(plugin, chart, 180, 100, 'mousemove');
    expect(current.onColumn).not.toHaveBeenCalled();
  });
});
