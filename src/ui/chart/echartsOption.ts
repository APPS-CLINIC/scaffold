import type { EChartsCoreOption } from 'echarts/core';
import {
  FILTER_ICON_PATH,
  MAX_BAR_WIDTH,
  MAX_COLUMNS_WITH_POINTS,
  seriesLayout,
} from './chartModel';
import type { ChartPalette, ChartProps } from './chartModel';

export type EChartsOptionInput = Pick<
  ChartProps,
  'kind' | 'categories' | 'series' | 'formatValue'
> & {
  /** With a label, the toolbox shows the filter icon. */
  filterLabel?: string;
};

/** ECharts settings for a chart; a pure function, so it is tested without a canvas. */
export function buildEChartsOption(
  { kind, categories, series, formatValue, filterLabel }: EChartsOptionInput,
  palette: ChartPalette,
  onFilter: () => void,
): EChartsCoreOption {
  const text = { color: palette.muted, fontFamily: palette.fontFamily };
  return {
    animationDuration: 300,
    textStyle: { fontFamily: palette.fontFamily, color: palette.text },
    // The series checkboxes and the values of a column are drawn around the plot, in the page.
    grid: { left: 8, right: 16, top: filterLabel ? 40 : 16, bottom: 8 },
    toolbox: filterLabel
      ? {
          right: 8,
          top: 4,
          itemSize: 18,
          iconStyle: { borderColor: palette.muted, color: palette.muted, borderWidth: 1 },
          emphasis: { iconStyle: { borderColor: palette.text, color: palette.text } },
          feature: {
            // ECharts calls a custom tool only when its name starts with `my`.
            myFilter: {
              show: true,
              title: filterLabel,
              icon: 'path://' + FILTER_ICON_PATH,
              onclick: onFilter,
            },
          },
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
