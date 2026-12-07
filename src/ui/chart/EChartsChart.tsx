import { useEffect, useLayoutEffect, useRef } from 'react';
import { init, use as registerChartParts } from 'echarts/core';
import type { ECharts } from 'echarts/core';
import { BarChart, LineChart } from 'echarts/charts';
import {
  GridComponent,
  LegendComponent,
  ToolboxComponent,
  TooltipComponent,
} from 'echarts/components';
import { CanvasRenderer } from 'echarts/renderers';
import { cx } from '../cx';
import { readChartPalette } from './chartModel';
import type { ChartProps } from './chartModel';
import { buildEChartsOption } from './echartsOption';

// Only the parts these charts draw, so the rest of ECharts stays out of the bundle.
registerChartParts([
  BarChart,
  LineChart,
  GridComponent,
  LegendComponent,
  ToolboxComponent,
  TooltipComponent,
  CanvasRenderer,
]);

/** A chart drawn with Apache ECharts. */
export function EChartsChart({
  kind,
  categories,
  series,
  label,
  height,
  formatValue,
  filter,
  className,
}: ChartProps) {
  const host = useRef<HTMLDivElement>(null);
  const chart = useRef<ECharts | null>(null);
  const onFilter = useRef(filter?.onOpen);
  useLayoutEffect(() => {
    onFilter.current = filter?.onOpen;
  });

  useEffect(() => {
    const element = host.current;
    if (!element) return;
    const instance = init(element, undefined, { renderer: 'canvas' });
    chart.current = instance;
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
        () => onFilter.current?.(),
      ),
      { notMerge: true },
    );
  }, [kind, categories, series, formatValue, filterLabel]);

  return (
    <div
      ref={host}
      role="img"
      aria-label={label}
      style={{ height }}
      className={cx('w-full', className)}
    />
  );
}
