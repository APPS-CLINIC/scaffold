import { describe, expect, it, vi } from 'vitest';
import { columnBarsWidth, columnTop, columnsInImage, seriesLayout } from './chartModel';
import type { ChartKind, ChartPalette, ChartSeries } from './chartModel';
import { buildEChartsImageOption, buildEChartsOption } from './echartsOption';

const palette: ChartPalette = {
  text: '#333333',
  muted: '#687280',
  gridLine: '#eef1f4',
  axisLine: '#e1e5ea',
  fontFamily: 'Arial',
};
const series: ChartSeries[] = [
  { id: 'granted', name: 'Granted', values: [7, 7, 7], color: '#333333' },
  { id: 'used', name: 'Used', values: [1, 2, 3], color: '#111111' },
  { id: 'available', name: 'Available', values: [4, 5, 6], color: '#222222' },
];
const categories = ['1 Dec', '2 Dec', '3 Dec'];
const formatValue = (value: number) => `${value} PLN`;

interface EChartsSeries {
  id: string;
  type: string;
  color: string;
  data: (number | null)[];
  stack?: string;
  barGap?: string;
  z?: number;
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
  it('draws bars side by side, stacked, as lines, or stacked under lines', () => {
    const layouts = (kind: ChartKind) =>
      [0, 1, 2].map((index) => seriesLayout(kind, undefined, index));
    expect(layouts('bar')).toEqual(Array(3).fill({ type: 'bar', stacked: false }));
    expect(layouts('stackedBar')).toEqual(Array(3).fill({ type: 'bar', stacked: true }));
    expect(layouts('line')).toEqual(Array(3).fill({ type: 'line', stacked: false }));
    expect(layouts('barLine')).toEqual([
      { type: 'line', stacked: false },
      { type: 'bar', stacked: true },
      { type: 'bar', stacked: true },
    ]);
    // A series marked as a line joins the first one above the stack.
    expect(seriesLayout('barLine', { line: true }, 3)).toEqual({ type: 'line', stacked: false });
    expect(seriesLayout('stackedBar', { line: true }, 3)).toEqual({ type: 'bar', stacked: true });
  });
});

describe('columnTop', () => {
  it('is the top of the bars, or the highest point where no bar is drawn', () => {
    expect(columnTop('stackedBar', series, 0)).toBe(1 + 4 + 7);
    // The line above the stack stays outside the outline.
    expect(columnTop('barLine', series, 0)).toBe(1 + 4);
    expect(columnTop('barLine', series, 2)).toBe(3 + 6);
    expect(columnTop('bar', series, 1)).toBe(7);
    expect(columnTop('line', series, 1)).toBe(7);
    expect(columnTop('barLine', hide('used', 'available'), 0)).toBe(7);
  });

  it('leaves out what is hidden, so the bars above a hidden bar drop', () => {
    expect(columnTop('stackedBar', hide('used'), 0)).toBe(7 + 4);
    expect(columnTop('stackedBar', hide('available'), 0)).toBe(7 + 1);
    expect(columnTop('barLine', hide('granted'), 0)).toBe(1 + 4);
    expect(columnTop('line', hide('used', 'available', 'granted'), 0)).toBeNull();
  });
});

describe('buildEChartsOption', () => {
  it('draws a stack as bars from the axis, one behind the other, the bottom one in front', () => {
    expect(echartsSeries('bar').map((item) => [item.data, item.barGap])).toEqual([
      [[7, 7, 7], '30%'],
      [[1, 2, 3], '30%'],
      [[4, 5, 6], '30%'],
    ]);
    // Each bar ends where its part of the stack ends, so a round top sits in the colour of the
    // bar above it.
    expect(echartsSeries('stackedBar').map((item) => [item.data, item.barGap, item.z])).toEqual([
      [[7, 7, 7], '-100%', 4],
      [[8, 9, 10], '-100%', 3],
      [[12, 14, 16], '-100%', 2],
    ]);
    expect(echartsSeries('barLine').map((item) => [item.type, item.data, item.z])).toEqual([
      ['line', [7, 7, 7], 5],
      ['bar', [1, 2, 3], 3],
      ['bar', [5, 7, 9], 2],
    ]);
    expect(echartsSeries('barLine').map((item) => item.stack)).toEqual([
      undefined,
      undefined,
      undefined,
    ]);
  });

  it('leaves a bar of no height out of its stack and stacks negative values apart', () => {
    const drawn = echartsSeries('stackedBar', [
      { id: 'used', name: 'Used', values: [3, 0, -2], color: '#111111' },
      { id: 'available', name: 'Available', values: [0, 4, 5], color: '#222222' },
      { id: 'exceeded', name: 'Exceeded', values: [2, 0, -1], color: '#ff0000' },
    ]);
    expect(drawn.map((item) => item.data)).toEqual([
      [3, null, -2],
      [null, 4, 5],
      [5, null, -3],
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

  it('leaves out hidden series, so the bars above a hidden bar drop', () => {
    const drawn = echartsSeries('barLine', hide('used', 'granted'));
    expect(drawn.map((item) => [item.id, item.color, item.data])).toEqual([
      ['available', '#222222', [4, 5, 6]],
    ]);
    expect(echartsSeries('stackedBar', hide('used')).map((item) => item.data)).toEqual([
      [7, 7, 7],
      [11, 12, 13],
    ]);
    expect(echartsSeries('bar', hide('used')).map((item) => item.id)).toEqual([
      'granted',
      'available',
    ]);
  });

  it('draws lines without points and bars with round tops, on a line at every axis value', () => {
    expect(echartsSeries('line').map((item) => item.showSymbol)).toEqual([false, false, false]);
    const option = buildEChartsOption(
      { kind: 'stackedBar', categories, series, formatValue, barRadius: 6 },
      palette,
      vi.fn(),
    );
    expect(
      (option.series as { itemStyle: { borderRadius: number[] } }[]).map(
        (item) => item.itemStyle.borderRadius,
      ),
    ).toEqual([
      [6, 6, 0, 0],
      [6, 6, 0, 0],
      [6, 6, 0, 0],
    ]);
    expect(option.yAxis).toMatchObject({
      splitLine: { show: true, lineStyle: { color: palette.gridLine } },
    });
  });

  it('keeps bars from 8 px to as wide as the chart asks, and the clicked column outline with them', () => {
    const widths = (input: Partial<Parameters<typeof buildEChartsOption>[0]> = {}) =>
      (
        buildEChartsOption(
          { kind: 'stackedBar', categories, series, formatValue, ...input },
          palette,
          vi.fn(),
        ).series as { barMaxWidth: number; barMinWidth?: number }[]
      ).map((item) => [item.barMinWidth, item.barMaxWidth]);
    expect(widths()).toEqual(Array(3).fill([8, 80]));
    expect(widths({ barMaxWidth: 14 })).toEqual(Array(3).fill([8, 14]));
    // All of more than sixty columns at once: thinner bars, so they stay apart.
    const days = Array.from({ length: 61 }, (_, index) => String(index));
    const many = series.map((item) => ({ ...item, values: days.map(() => 1) }));
    expect(widths({ categories: days, series: many, showAll: true })).toEqual(
      Array(3).fill([undefined, 80]),
    );
    expect(widths({ categories: days, series: many })).toEqual(Array(3).fill([8, 80]));
    // 60% of the column, from 8 px up to the widest bar.
    expect(columnBarsWidth(40, 1)).toBe(24);
    expect(columnBarsWidth(40, 1, 14)).toBe(14);
    expect(columnBarsWidth(20, 1, 14)).toBe(12);
    expect(columnBarsWidth(10, 1, 14)).toBe(8);
    expect(columnBarsWidth(10, 1, 14, 0)).toBe(6);
  });

  it('labels only the columns asked for, or leaves the choice to the axis', () => {
    const labelInterval = (option: ReturnType<typeof buildEChartsOption>) =>
      (option.xAxis as { axisLabel: { interval?: (index: number) => boolean } }).axisLabel.interval;
    const showColumnLabel = (index: number) => index !== 1;
    const interval = labelInterval(
      buildEChartsOption(
        { kind: 'bar', categories, showColumnLabel, series, formatValue },
        palette,
        vi.fn(),
      ),
    );
    expect([0, 1, 2].map((index) => interval?.(index))).toEqual([true, false, true]);
    expect(
      labelInterval(
        buildEChartsOption({ kind: 'bar', categories, series, formatValue }, palette, vi.fn()),
      ),
    ).toBeUndefined();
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

describe('columnsInImage', () => {
  const days = Array.from({ length: 90 }, (_, index) => String(index));
  const long = series.map((item) => ({ ...item, values: days.map(Number) }));

  it('holds the window in view while the plot scrolls, or every column', () => {
    const chart = { categories: days, series: long };
    const view = columnsInImage(chart, { first: 20, showAll: false }, 'view');
    expect(view.categories).toEqual(days.slice(20, 80));
    expect(view.series.map((item) => item.values.length)).toEqual([60, 60, 60]);
    expect(view.series[0]?.values[0]).toBe(20);

    expect(columnsInImage(chart, { first: 20, showAll: false }, 'all').categories).toBe(days);
    expect(columnsInImage(chart, { first: 20, showAll: true }, 'view').categories).toBe(days);
    expect(columnsInImage({ categories, series }, { first: 0, showAll: false }, 'view')).toEqual({
      categories,
      series,
    });
  });

  it('labels the same columns in the window as on the page', () => {
    const showColumnLabel = (index: number) => index % 10 === 0;
    const view = columnsInImage(
      { categories: days, series: long, showColumnLabel },
      { first: 25, showAll: false },
      'view',
    );
    expect([0, 5, 15].map((index) => view.showColumnLabel?.(index))).toEqual([false, true, true]);
  });
});

describe('buildEChartsImageOption', () => {
  const input = { kind: 'barLine' as const, categories, formatValue, unit: 'PLN' };

  it('draws the plot without tools or scroll bar, with the legend and the unit above it', () => {
    const option = buildEChartsImageOption(
      { ...input, series: hide('used'), background: 'white', legend: true },
      palette,
    );
    expect(option).toMatchObject({
      animation: false,
      backgroundColor: '#ffffff',
      toolbox: { show: false },
      dataZoom: [],
      grid: { top: 56 },
      legend: { selectedMode: false, textStyle: { color: '#333333', fontFamily: 'Arial' } },
      yAxis: { type: 'value', name: 'PLN' },
    });
    expect((option.series as EChartsSeries[]).map((item) => item.id)).toEqual([
      'granted',
      'available',
    ]);
  });

  it('draws a series marked as a line as a line, also in a window of the columns', () => {
    const days = Array.from({ length: 90 }, (_, index) => String(index));
    const marked = [
      ...series,
      { id: 'max', name: 'Max', values: [9, 9, 9], color: '#444444', line: true },
    ].map((item) => ({ ...item, values: days.map(Number) }));
    const window = columnsInImage(
      { categories: days, series: marked },
      { first: 10, showAll: false },
      'view',
    );
    const option = buildEChartsImageOption(
      { ...input, ...window, background: 'white', legend: true },
      palette,
    );
    expect(
      (option.series as EChartsSeries[]).map((item) => [item.id, item.type, item.barGap ?? null]),
    ).toEqual([
      ['granted', 'line', null],
      ['used', 'bar', '-100%'],
      ['available', 'bar', '-100%'],
      ['max', 'line', null],
    ]);
  });

  it('quotes a font name so that it fits in the style attribute of an SVG', () => {
    const option = buildEChartsImageOption(
      { ...input, series, background: 'white', legend: true },
      { ...palette, fontFamily: '"Segoe UI", Arial' },
    );
    expect(option.legend).toMatchObject({ textStyle: { fontFamily: "'Segoe UI', Arial" } });
    expect(JSON.stringify(option)).not.toContain('\\"Segoe UI\\"');
  });

  it('leaves the legend and the unit out on a transparent background when asked', () => {
    const option = buildEChartsImageOption(
      { ...input, series, background: 'transparent', legend: false },
      palette,
    );
    expect(option.backgroundColor).toBe('transparent');
    expect(option.legend).toBeUndefined();
    expect(option.grid).toMatchObject({ top: 16 });
    expect((option.yAxis as { name?: string }).name).toBeUndefined();
  });
});
