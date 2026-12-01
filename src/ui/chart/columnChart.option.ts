import type { EChartsCoreOption } from 'echarts/core';

export type ColumnChartSeriesKind = 'bar' | 'line';

export interface ColumnChartSeries {
  id: string;
  /** Shown in the picture's legend. */
  name: string;
  kind: ColumnChartSeriesKind;
  color: string;
  /** One value per column, in the units of the value axis. */
  values: readonly number[];
  /** Bars with the same stack id are drawn on top of each other, in series order. */
  stack?: string;
  lineType?: 'solid' | 'dashed' | 'dotted';
  visible: boolean;
}

/**
 * What a hidden series leaves behind: `drop` takes it out, so the bars above it move down;
 * `keep` leaves an empty space of its height, so the other bars stay where they were.
 */
export type HiddenSeriesMode = 'drop' | 'keep';

export interface ColumnChartPalette {
  text: string;
  muted: string;
  gridLine: string;
  axisLine: string;
  surface: string;
  accent: string;
  fontFamily: string;
}

export interface ColumnChartSnapshot {
  title: string;
  subtitle?: string;
}

export interface ColumnChartOptionInput {
  categories: readonly string[];
  series: readonly ColumnChartSeries[];
  hiddenSeries: HiddenSeriesMode;
  valueAxisName?: string;
  formatValue: (value: number) => string;
  /** Above this many columns the chart shows a window of them with a scrollbar. */
  maxVisibleColumns: number;
  /** The first column of the window. */
  windowStart: number;
  selectedIndex: number | null;
  palette: ColumnChartPalette;
  /** A still picture: every column, a title and a legend, no scrollbar or selection. */
  snapshot?: ColumnChartSnapshot;
}

export const SELECTION_SERIES_ID = 'column-chart-selection';

const SCROLLBAR_HEIGHT = 8;

/** The window's first column, kept inside the columns there are. */
export function clampWindowStart(start: number, columns: number, maxVisible: number): number {
  return Math.min(Math.max(0, Math.round(start)), Math.max(0, columns - maxVisible));
}

/** Whether the chart needs a scrollbar for this many columns. */
export function scrolls(columns: number, maxVisible: number): boolean {
  return columns > maxVisible;
}

/** The series the chart draws: visible ones, plus hidden stacked bars kept as empty space. */
export function drawnSeries(
  series: readonly ColumnChartSeries[],
  hiddenSeries: HiddenSeriesMode,
): ColumnChartSeries[] {
  return series.filter(
    (entry) =>
      entry.visible || (hiddenSeries === 'keep' && entry.kind === 'bar' && entry.stack != null),
  );
}

/** The highest value drawn in a column: the top of each stack and every line. */
export function columnTop(
  series: readonly ColumnChartSeries[],
  hiddenSeries: HiddenSeriesMode,
  index: number,
): number | null {
  const stacks = new Map<string, number>();
  let top: number | null = null;
  for (const entry of drawnSeries(series, hiddenSeries)) {
    const value = entry.values[index] ?? 0;
    if (entry.kind === 'bar' && entry.stack != null) {
      const height = (stacks.get(entry.stack) ?? 0) + value;
      stacks.set(entry.stack, height);
      if (entry.visible) top = Math.max(top ?? 0, height);
    } else if (entry.visible) {
      top = Math.max(top ?? 0, value);
    }
  }
  return top;
}

function toEChartsSeries(entry: ColumnChartSeries) {
  const common = { id: entry.id, name: entry.name, data: [...entry.values] };
  if (entry.kind === 'line') {
    return {
      ...common,
      type: 'line',
      symbol: 'none',
      z: 3,
      lineStyle: { color: entry.color, width: 2, type: entry.lineType ?? 'solid' },
      itemStyle: { color: entry.color },
      emphasis: { disabled: true },
    };
  }
  return {
    ...common,
    type: 'bar',
    stack: entry.stack,
    barMaxWidth: 48,
    barCategoryGap: '20%',
    // A kept hidden bar holds its place in the stack but is neither seen nor hovered.
    silent: !entry.visible,
    itemStyle: { color: entry.visible ? entry.color : 'transparent' },
    emphasis: { disabled: true },
  };
}

/** ECharts settings for columns of stacked bars and lines over a category axis. */
export function buildColumnChartOption(input: ColumnChartOptionInput): EChartsCoreOption {
  const { categories, palette, snapshot } = input;
  const drawn = drawnSeries(input.series, input.hiddenSeries);
  const withScrollbar = !snapshot && scrolls(categories.length, input.maxVisibleColumns);
  const windowStart = clampWindowStart(
    input.windowStart,
    categories.length,
    input.maxVisibleColumns,
  );
  // A column with nothing drawn in it shows no selection.
  const selected =
    !snapshot &&
    input.selectedIndex != null &&
    input.selectedIndex < categories.length &&
    columnTop(input.series, input.hiddenSeries, input.selectedIndex) != null
      ? input.selectedIndex
      : null;

  return {
    animation: !snapshot,
    animationDuration: 300,
    animationDurationUpdate: 200,
    textStyle: { fontFamily: palette.fontFamily, color: palette.text },
    ...(snapshot
      ? {
          title: {
            text: snapshot.title,
            subtext: snapshot.subtitle,
            left: 0,
            top: 0,
            textStyle: { fontSize: 16, fontWeight: 600, color: palette.text },
            subtextStyle: { fontSize: 12, color: palette.muted },
          },
          legend: {
            data: drawn.filter((entry) => entry.visible).map((entry) => entry.name),
            left: 0,
            top: 52,
            itemWidth: 16,
            itemHeight: 8,
            textStyle: { color: palette.text },
          },
        }
      : {
          // Shades the column under the pointer; the details open on a click instead.
          tooltip: {
            trigger: 'axis',
            showContent: false,
            axisPointer: { type: 'shadow', shadowStyle: { color: palette.accent, opacity: 0.06 } },
          },
        }),
    grid: {
      left: 0,
      right: 8,
      top: snapshot ? 104 : 32,
      bottom: withScrollbar ? 32 : 8,
      containLabel: true,
    },
    xAxis: {
      type: 'category',
      data: [...categories],
      axisTick: { alignWithLabel: true, lineStyle: { color: palette.axisLine } },
      axisLine: { lineStyle: { color: palette.axisLine } },
      axisLabel: {
        color: palette.muted,
        hideOverlap: true,
        // "01 Sty 2024" reads as two lines, "01 Sty" over "2024".
        formatter: (label: string) => label.replace(/ (?=\S+$)/, '\n'),
      },
    },
    yAxis: {
      type: 'value',
      name: input.valueAxisName,
      nameTextStyle: { color: palette.muted, align: 'right' },
      axisLabel: { color: palette.muted, formatter: (value: number) => input.formatValue(value) },
      splitLine: { lineStyle: { color: palette.gridLine } },
    },
    dataZoom: withScrollbar
      ? [
          {
            type: 'slider',
            xAxisIndex: 0,
            startValue: windowStart,
            endValue: windowStart + input.maxVisibleColumns - 1,
            // A fixed number of columns: the slider scrolls, it does not zoom.
            zoomLock: true,
            brushSelect: false,
            showDetail: false,
            showDataShadow: false,
            height: SCROLLBAR_HEIGHT,
            bottom: 4,
            borderColor: 'transparent',
            borderRadius: SCROLLBAR_HEIGHT / 2,
            backgroundColor: palette.gridLine,
            fillerColor: palette.muted,
            handleSize: 0,
            moveHandleSize: 0,
          },
          {
            type: 'inside',
            xAxisIndex: 0,
            zoomLock: true,
            zoomOnMouseWheel: false,
            // The plain wheel keeps scrolling the page.
            moveOnMouseWheel: 'shift',
            moveOnMouseMove: true,
          },
        ]
      : [],
    series: [
      ...drawn.map(toEChartsSeries),
      {
        id: SELECTION_SERIES_ID,
        type: 'line',
        data: [],
        silent: true,
        markLine:
          selected == null
            ? undefined
            : {
                silent: true,
                symbol: 'none',
                animation: false,
                label: { show: false },
                lineStyle: { color: palette.accent, type: 'solid', width: 1 },
                data: [{ xAxis: selected }],
              },
      },
    ],
  };
}
