import { describe, expect, it } from 'vitest';
import {
  SELECTION_SERIES_ID,
  buildColumnChartOption,
  clampWindowStart,
  columnTop,
  drawnSeries,
} from './columnChart.option';
import type { ColumnChartOptionInput, ColumnChartSeries } from './columnChart.option';

const palette = {
  text: '#333333',
  muted: '#687280',
  gridLine: '#eef1f4',
  axisLine: '#e1e5ea',
  surface: '#ffffff',
  accent: '#262d62',
  fontFamily: 'ING Me',
};

function series(overrides: Partial<ColumnChartSeries> & Pick<ColumnChartSeries, 'id'>) {
  return {
    name: overrides.id,
    kind: 'bar',
    color: '#000000',
    values: [1, 2, 3],
    stack: 'usage',
    visible: true,
    ...overrides,
  } satisfies ColumnChartSeries;
}

const used = series({ id: 'used', values: [6, 10, 12] });
const free = series({ id: 'free', values: [4, 0, 0] });
const over = series({ id: 'over', values: [0, 0, 2] });
const limit = series({ id: 'limit', kind: 'line', stack: undefined, values: [10, 10, 10] });

function input(overrides: Partial<ColumnChartOptionInput> = {}): ColumnChartOptionInput {
  return {
    categories: ['01 Sty 2024', '02 Sty 2024', '03 Sty 2024'],
    series: [limit, used, free, over],
    hiddenSeries: 'keep',
    formatValue: (value) => `v${value}`,
    maxVisibleColumns: 60,
    windowStart: 0,
    selectedIndex: null,
    palette,
    ...overrides,
  };
}

type Option = ReturnType<typeof buildColumnChartOption> & {
  series: Array<Record<string, unknown> & { id: string }>;
  dataZoom: Array<Record<string, unknown>>;
  xAxis: { data: string[]; axisLabel: { formatter: (label: string) => string } };
  yAxis: { name?: string; axisLabel: { formatter: (value: number) => string } };
  legend?: { data: string[] };
  title?: { text: string; subtext?: string };
};

const build = (overrides?: Partial<ColumnChartOptionInput>) =>
  buildColumnChartOption(input(overrides)) as Option;

const seriesIds = (option: Option) => option.series.map((entry) => entry.id);

describe('drawnSeries', () => {
  it('leaves a hidden stacked bar in place when hidden series are kept', () => {
    const hidden = { ...used, visible: false };
    expect(drawnSeries([hidden, free], 'keep')).toEqual([hidden, free]);
    expect(drawnSeries([hidden, free], 'drop')).toEqual([free]);
  });

  it('never keeps a hidden line', () => {
    expect(drawnSeries([{ ...limit, visible: false }], 'keep')).toEqual([]);
  });
});

describe('columnTop', () => {
  it('is the top of the stack or the highest line', () => {
    expect(columnTop([limit, used, free, over], 'keep', 2)).toBe(14);
    expect(columnTop([limit, used, free], 'keep', 1)).toBe(10);
  });

  it('counts a kept hidden bar below a visible one', () => {
    expect(columnTop([{ ...used, visible: false }, free], 'keep', 0)).toBe(10);
    expect(columnTop([{ ...used, visible: false }, free], 'drop', 0)).toBe(4);
  });

  it('has no top when nothing is visible', () => {
    expect(columnTop([{ ...used, visible: false }], 'keep', 0)).toBeNull();
  });
});

describe('clampWindowStart', () => {
  it('keeps the window inside the columns', () => {
    expect(clampWindowStart(-3, 100, 60)).toBe(0);
    expect(clampWindowStart(55, 100, 60)).toBe(40);
    expect(clampWindowStart(12.6, 100, 60)).toBe(13);
    expect(clampWindowStart(5, 30, 60)).toBe(0);
  });
});

describe('buildColumnChartOption', () => {
  it('draws the series in order with the selection layer last', () => {
    expect(seriesIds(build())).toEqual(['limit', 'used', 'free', 'over', SELECTION_SERIES_ID]);
    const [line, bar] = build().series;
    expect(line).toMatchObject({ type: 'line', symbol: 'none' });
    expect(bar).toMatchObject({ type: 'bar', stack: 'usage', itemStyle: { color: '#000000' } });
  });

  it('keeps a hidden bar as transparent space or drops it', () => {
    const hidden = [limit, { ...used, visible: false }, free, over];
    expect(build({ series: hidden }).series[1]).toMatchObject({
      id: 'used',
      silent: true,
      itemStyle: { color: 'transparent' },
    });
    expect(seriesIds(build({ series: hidden, hiddenSeries: 'drop' }))).toEqual([
      'limit',
      'free',
      'over',
      SELECTION_SERIES_ID,
    ]);
  });

  it('draws only the grid and axes when every series is hidden', () => {
    const none = [limit, used, free, over].map((entry) => ({ ...entry, visible: false }));
    expect(seriesIds(build({ series: none, hiddenSeries: 'drop' }))).toEqual([SELECTION_SERIES_ID]);
  });

  it('shows up to the limit of columns without a scrollbar', () => {
    const categories = Array.from({ length: 60 }, (_, index) => `d${index}`);
    expect(build({ categories }).dataZoom).toEqual([]);
  });

  it('scrolls a fixed window of columns past the limit', () => {
    const categories = Array.from({ length: 61 }, (_, index) => `d${index}`);
    const [slider, inside] = build({ categories, windowStart: 1 }).dataZoom;
    expect(slider).toMatchObject({
      type: 'slider',
      startValue: 1,
      endValue: 60,
      zoomLock: true,
      brushSelect: false,
    });
    expect(inside).toMatchObject({ type: 'inside', zoomLock: true, moveOnMouseWheel: 'shift' });
  });

  it('marks the selected column', () => {
    const selection = build({ selectedIndex: 2 }).series.at(-1);
    expect(selection).toMatchObject({ markLine: { data: [{ xAxis: 2 }] } });
    expect(build().series.at(-1)?.markLine).toBeUndefined();
    expect(build({ selectedIndex: 3 }).series.at(-1)?.markLine).toBeUndefined();
    const hidden = [limit, used, free, over].map((entry) => ({ ...entry, visible: false }));
    expect(build({ selectedIndex: 2, series: hidden }).series.at(-1)?.markLine).toBeUndefined();
  });

  it('labels the axes with the given texts and formatter', () => {
    const option = build({ valueAxisName: 'PLN' });
    expect(option.xAxis.data).toEqual(['01 Sty 2024', '02 Sty 2024', '03 Sty 2024']);
    expect(option.xAxis.axisLabel.formatter('01 Sty 2024')).toBe('01 Sty\n2024');
    expect(option.yAxis.name).toBe('PLN');
    expect(option.yAxis.axisLabel.formatter(1500)).toBe('v1500');
  });

  it('makes a picture with every column, a title and the visible series in the legend', () => {
    const categories = Array.from({ length: 90 }, (_, index) => `d${index}`);
    const option = build({
      categories,
      selectedIndex: 4,
      series: [limit, { ...used, visible: false }, free, over],
      snapshot: { title: 'Facility 1', subtitle: '01.01.2024 – 30.03.2024' },
    });
    expect(option.dataZoom).toEqual([]);
    expect(option.animation).toBe(false);
    expect(option.title).toMatchObject({ text: 'Facility 1', subtext: '01.01.2024 – 30.03.2024' });
    expect(option.legend?.data).toEqual(['limit', 'free', 'over']);
    expect(option.series.at(-1)?.markLine).toBeUndefined();
    expect(option).not.toHaveProperty('tooltip');
  });
});
