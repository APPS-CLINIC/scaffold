import { useEffect, useLayoutEffect, useRef } from 'react';
import { init, use as registerChartParts } from 'echarts/core';
import type { ECharts } from 'echarts/core';
import { BarChart, LineChart } from 'echarts/charts';
import { GridComponent, ToolboxComponent } from 'echarts/components';
import { CanvasRenderer } from 'echarts/renderers';
import { ChartFrame } from './ChartFrame';
import {
  MAX_BAR_WIDTH,
  POINT_COLUMN_HALF_WIDTH,
  barsInColumn,
  columnTop,
  readChartPalette,
} from './chartModel';
import type { ChartProps, ColumnHit, PlotProps } from './chartModel';
import { buildEChartsOption } from './echartsOption';

// Only the parts these charts draw, so the rest of ECharts stays out of the bundle.
registerChartParts([BarChart, LineChart, GridComponent, ToolboxComponent, CanvasRenderer]);

/** The clicked column, or null outside the plot or where nothing is drawn. */
function columnAt(chart: ECharts, plot: PlotProps, x: number, y: number): ColumnHit | null {
  const count = plot.categories.length;
  if (count === 0 || !chart.containPixel('grid', [x, y])) return null;
  const [value] = chart.convertFromPixel({ gridIndex: 0 }, [x, y]) as number[];
  if (value === undefined || !Number.isFinite(value)) return null;
  const index = Math.min(count - 1, Math.max(0, Math.round(value)));
  const top = columnTop(plot.kind, plot.series, index);
  if (top === null) return null;
  const pixel = (column: number, amount: number) =>
    chart.convertToPixel({ gridIndex: 0 }, [column, amount]) as number[];
  const [middle = x, high = y] = pixel(index, top);
  const [, bottom = y] = pixel(index, 0);
  const column = count > 1 ? Math.abs((pixel(1, 0)[0] ?? 0) - (pixel(0, 0)[0] ?? 0)) : 0;
  // ECharts leaves a fifth of a column between groups and 30% of a bar between bars.
  const bars = barsInColumn(plot.kind, plot.series);
  const bar = Math.min(MAX_BAR_WIDTH, (column * 0.8) / (bars + 0.3 * (bars - 1)));
  const half = bars === 0 ? POINT_COLUMN_HALF_WIDTH : (bars * bar + 0.3 * bar * (bars - 1)) / 2;
  return { index, x: middle, left: middle - half, right: middle + half, top: high, bottom };
}

function EChartsPlot(props: PlotProps) {
  const { kind, categories, series, label, height, formatValue, filter } = props;
  const host = useRef<HTMLDivElement>(null);
  const chart = useRef<ECharts | null>(null);
  const latest = useRef(props);
  useLayoutEffect(() => {
    latest.current = props;
  });

  useEffect(() => {
    const element = host.current;
    if (!element) return;
    const instance = init(element, undefined, { renderer: 'canvas' });
    chart.current = instance;
    // The whole column answers, not only its bars: a thin or empty bar is hard to hit.
    instance.getZr().on('click', (event) => {
      const hit = columnAt(instance, latest.current, event.offsetX, event.offsetY);
      if (hit) latest.current.onColumn(hit);
    });
    const observer =
      typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(() => instance.resize());
    observer?.observe(element);
    return () => {
      observer?.disconnect();
      instance.dispose();
      chart.current = null;
    };
  }, []);

  const filterLabel = filter?.label;
  useEffect(() => {
    chart.current?.setOption(
      buildEChartsOption(
        { kind, categories, series, formatValue, filterLabel },
        readChartPalette(),
        () => latest.current.filter?.onOpen(),
      ),
      { notMerge: true },
    );
  }, [kind, categories, series, formatValue, filterLabel]);

  return <div ref={host} role="img" aria-label={label} style={{ height }} className="w-full" />;
}

/** A chart drawn with Apache ECharts. */
export function EChartsChart(props: ChartProps) {
  return <ChartFrame {...props} plot={EChartsPlot} />;
}
