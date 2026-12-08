import type { EChartsCoreOption } from 'echarts/core';
import {
  FILTER_ICON_PATH,
  MAX_BAR_WIDTH,
  MAX_COLUMNS_WITH_POINTS,
  MAX_VISIBLE_COLUMNS,
  SCROLL_BAR_SPACE,
  firstInView,
  scrolls,
  seriesLayout,
} from './chartModel';
import type { ChartPalette, ChartProps } from './chartModel';

export type EChartsOptionInput = Pick<
  ChartProps,
  'kind' | 'categories' | 'series' | 'formatValue'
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

/** ECharts settings for a chart; a pure function, so it is tested without a canvas. */
export function buildEChartsOption(
  {
    kind,
    categories,
    series,
    formatValue,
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
      axisLabel: { ...text, lineHeight: 16 },
      axisLine: { lineStyle: { color: palette.axisLine } },
      axisTick: { show: false },
    },
    yAxis: {
      type: 'value',
      axisLabel: { ...text, formatter: (value: number) => formatValue(value) },
      splitLine: { lineStyle: { color: palette.gridLine } },
    },
    series: series.flatMap((item, index) => {
      const layout = seriesLayout(kind, index, series.length);
      // A hidden bar stays in its stack, unpainted, so the bars above it keep their place.
      // Anything else hidden is left out, and the bars beside it take its room.
      if (item.hidden && !layout.stacked) return [];
      return [
        {
          id: item.id,
          name: item.name,
          type: layout.type,
          data: [...item.values],
          color: item.hidden ? 'transparent' : item.color,
          ...(layout.stacked ? { stack: 'total' } : {}),
          ...(layout.type === 'bar'
            ? { barMaxWidth: MAX_BAR_WIDTH, emphasis: { disabled: true } }
            : {
                showSymbol: categories.length <= MAX_COLUMNS_WITH_POINTS,
                lineStyle: { width: 2 },
                emphasis: { disabled: true },
                z: 3,
              }),
        },
      ];
    }),
  };
}
