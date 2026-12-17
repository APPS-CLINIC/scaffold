import type { EChartsCoreOption } from 'echarts/core';
import {
  BAR_COLUMN_SHARE,
  BAR_GAP,
  FILTER_ICON_PATH,
  MAX_BAR_WIDTH,
  MAX_VISIBLE_COLUMNS,
  MIN_BAR_WIDTH,
  SCROLL_BAR_SPACE,
  firstInView,
  scrolls,
  seriesLayout,
} from './chartModel';
import type {
  ChartImageOptions,
  ChartImageRequest,
  ChartKind,
  ChartPalette,
  ChartProps,
  ChartSeries,
} from './chartModel';

export type EChartsOptionInput = Pick<
  ChartProps,
  'kind' | 'categories' | 'showColumnLabel' | 'series' | 'formatValue' | 'barRadius' | 'barMaxWidth'
> & {
  /** With a label, the toolbox shows the filter icon. */
  filterLabel?: string;
  /** The first column in view when the chart scrolls. */
  first?: number;
  /** All the columns at once instead of a window of them. */
  showAll?: boolean;
  /** With a label, a chart with more columns than fit shows a tool to switch between both. */
  viewLabel?: string;
};

/** Arrows apart, for all the columns, and towards each other, for a window of them. */
const SHOW_ALL_ICON_PATH = 'M2 12l5-5v3.5h10V7l5 5-5 5v-3.5H7V17z';
const SCROLL_ICON_PATH = 'M2 9.5h6V7l4 5-4 5v-2.5H2zm20 0h-6V7l-4 5 4 5v-2.5h6z';

/**
 * Where each bar of a stack ends, by the series' place in the list: its own value plus the
 * values of the visible bars under it, positive and negative values apart. A stack is drawn as
 * bars that all start at the axis, one behind the other, so a round top sits in the colour of
 * the bar above it. Null where a bar's own value is 0: a bar of no height leaves no edge of its
 * colour around the bar in front of it.
 */
function stackTops(
  kind: ChartKind,
  series: readonly ChartSeries[],
): Map<number, (number | null)[]> {
  const positive: number[] = [];
  const negative: number[] = [];
  const tops = new Map<number, (number | null)[]>();
  series.forEach((item, index) => {
    const layout = seriesLayout(kind, item, index);
    if (item.hidden || layout.type !== 'bar' || !layout.stacked) return;
    tops.set(
      index,
      item.values.map((value, column) => {
        const sums = value < 0 ? negative : positive;
        const top = (sums[column] ?? 0) + value;
        sums[column] = top;
        return value === 0 ? null : top;
      }),
    );
  });
  return tops;
}

/** ECharts settings for a chart; a pure function, so it is tested without a canvas. */
export function buildEChartsOption(
  {
    kind,
    categories,
    showColumnLabel,
    series,
    formatValue,
    barRadius = 0,
    barMaxWidth = MAX_BAR_WIDTH,
    filterLabel,
    first = 0,
    showAll = false,
    viewLabel,
  }: EChartsOptionInput,
  palette: ChartPalette,
  onFilter: () => void,
  onToggleView: () => void = () => {},
): EChartsCoreOption {
  const text = { color: palette.muted, fontFamily: palette.fontFamily };
  const tooMany = scrolls(categories.length);
  const scrolling = tooMany && !showAll;
  const start = firstInView(categories.length, first);
  const tools = {
    ...(tooMany && viewLabel
      ? {
          // ECharts calls a custom tool only when its name starts with `my`.
          myView: {
            show: true,
            title: viewLabel,
            icon: 'path://' + (showAll ? SCROLL_ICON_PATH : SHOW_ALL_ICON_PATH),
            onclick: onToggleView,
          },
        }
      : {}),
    ...(filterLabel
      ? {
          myFilter: {
            show: true,
            title: filterLabel,
            icon: 'path://' + FILTER_ICON_PATH,
            onclick: onFilter,
          },
        }
      : {}),
  };
  const hasTools = Object.keys(tools).length > 0;
  const tops = stackTops(kind, series);
  // The bar at the bottom of a stack is in front, and the lines are in front of every bar.
  const stackZ = (index: number) => 2 + [...tops.keys()].reverse().indexOf(index);
  const lineZ = 3 + tops.size;
  return {
    animationDuration: 300,
    textStyle: { fontFamily: palette.fontFamily, color: palette.text },
    // The series checkboxes and the values of a column are drawn around the plot, in the page.
    grid: {
      left: 8,
      right: 16,
      top: hasTools ? 40 : 16,
      bottom: 8 + (scrolling ? SCROLL_BAR_SPACE : 0),
      // The axis labels fit inside these bounds, so they stay clear of the scroll bar.
      outerBounds: { left: 0, right: 0, top: 0, bottom: scrolling ? SCROLL_BAR_SPACE : 0 },
    },
    // Above the limit the plot shows a window of columns and a bar under it moves the window.
    dataZoom: scrolling
      ? [
          {
            type: 'slider',
            xAxisIndex: 0,
            startValue: start,
            endValue: start + MAX_VISIBLE_COLUMNS - 1,
            // A scroll bar: the window keeps its width, with no handles and no preview.
            zoomLock: true,
            brushSelect: false,
            showDetail: false,
            showDataShadow: false,
            handleSize: 0,
            moveHandleSize: 0,
            bottom: 4,
            height: 8,
            borderColor: 'transparent',
            borderRadius: 4,
            backgroundColor: palette.gridLine,
            fillerColor: palette.axisLine,
          },
        ]
      : [],
    toolbox: hasTools
      ? {
          right: 8,
          top: 4,
          itemSize: 18,
          itemGap: 12,
          iconStyle: { borderColor: palette.muted, color: palette.muted, borderWidth: 1 },
          emphasis: { iconStyle: { borderColor: palette.text, color: palette.text } },
          feature: tools,
        }
      : { show: false },
    xAxis: {
      type: 'category',
      data: [...categories],
      // A label may hold a line break, such as the year under the day.
      axisLabel: {
        ...text,
        lineHeight: 16,
        ...(showColumnLabel ? { interval: (index: number) => showColumnLabel(index) } : {}),
      },
      axisLine: { lineStyle: { color: palette.axisLine } },
      axisTick: { show: false },
    },
    yAxis: {
      type: 'value',
      axisLabel: { ...text, formatter: (value: number) => formatValue(value) },
      // A line across the plot at every value on the axis.
      splitLine: { show: true, lineStyle: { color: palette.gridLine } },
    },
    series: series.flatMap((item, index) => {
      const layout = seriesLayout(kind, item, index);
      // A hidden series is left out: the bars above it in a stack drop down, and the bars
      // beside it take its room.
      if (item.hidden) return [];
      const stackTop = tops.get(index);
      return [
        {
          id: item.id,
          name: item.name,
          type: layout.type,
          data: stackTop ?? [...item.values],
          color: item.color,
          ...(layout.type === 'bar'
            ? {
                barMaxWidth,
                // All of more than sixty columns at once get thinner bars, so they stay apart.
                ...(tooMany && showAll ? {} : { barMinWidth: MIN_BAR_WIDTH }),
                barCategoryGap: Math.round((1 - BAR_COLUMN_SHARE) * 100) + '%',
                // The bars of a stack overlap; other bars stand side by side.
                barGap: stackTop ? '-100%' : Math.round(BAR_GAP * 100) + '%',
                // Every bar is rounded on top. In a stack the bar above fills the corners
                // around the round top of the bar in front of it.
                itemStyle: { borderRadius: [barRadius, barRadius, 0, 0] },
                emphasis: { disabled: true },
                ...(stackTop ? { z: stackZ(index) } : {}),
              }
            : {
                showSymbol: false,
                lineStyle: { width: 3 },
                emphasis: { disabled: true },
                z: lineZ,
              }),
        },
      ];
    }),
  };
}

/** Room above the plot of an image for the names of the series, in pixels. */
export const IMAGE_LEGEND_SPACE = 40;

export type EChartsImageOptionInput = Pick<
  ChartImageRequest,
  | 'kind'
  | 'categories'
  | 'showColumnLabel'
  | 'series'
  | 'formatValue'
  | 'unit'
  | 'barRadius'
  | 'barMaxWidth'
> &
  Pick<ChartImageOptions, 'background' | 'legend'>;

/**
 * ECharts settings for an image of a chart: its columns without the tools and the scroll bar,
 * on a white or transparent background, with the names of the drawn series and the unit above
 * the plot when asked. The page shows those around the plot, outside the canvas.
 */
export function buildEChartsImageOption(
  {
    kind,
    categories,
    showColumnLabel,
    series,
    formatValue,
    unit,
    barRadius,
    barMaxWidth,
    background,
    legend,
  }: EChartsImageOptionInput,
  screenPalette: ChartPalette,
): EChartsCoreOption {
  // An SVG keeps the font inside a quoted style attribute, so a font name such as
  // "Segoe UI" has to be quoted with single quotes there.
  const palette = { ...screenPalette, fontFamily: screenPalette.fontFamily.replaceAll('"', "'") };
  const option = buildEChartsOption(
    {
      kind,
      categories,
      showColumnLabel,
      series,
      formatValue,
      barRadius,
      barMaxWidth,
      showAll: true,
    },
    palette,
    () => {},
  );
  const text = { color: palette.text, fontFamily: palette.fontFamily };
  return {
    ...option,
    animation: false,
    backgroundColor: background === 'white' ? '#ffffff' : 'transparent',
    grid: { ...(option.grid as object), top: 16 + (legend ? IMAGE_LEGEND_SPACE : 0) },
    ...(legend
      ? {
          legend: { left: 0, top: 4, itemGap: 16, selectedMode: false, textStyle: text },
          yAxis: {
            ...(option.yAxis as object),
            ...(unit
              ? {
                  name: unit,
                  nameGap: 12,
                  nameTextStyle: {
                    ...text,
                    color: palette.muted,
                    fontWeight: 'bold',
                    align: 'left',
                  },
                }
              : {}),
          },
        }
      : {}),
  };
}
