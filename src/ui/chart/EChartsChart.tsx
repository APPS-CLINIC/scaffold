import { useEffect, useLayoutEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { init, use as registerChartParts } from 'echarts/core';
import type { ECharts } from 'echarts/core';
import { BarChart, LineChart } from 'echarts/charts';
import { DataZoomSliderComponent, GridComponent, ToolboxComponent } from 'echarts/components';
import { CanvasRenderer } from 'echarts/renderers';
import { ChartFrame } from './ChartFrame';
import {
  SCROLL_BAR_SPACE,
  barsInColumn,
  columnBarsWidth,
  columnTop,
  readChartPalette,
  scrolls,
} from './chartModel';
import type { ChartImageExport, ChartProps, ColumnHit, PlotProps } from './chartModel';
import { IMAGE_LEGEND_SPACE, buildEChartsImageOption, buildEChartsOption } from './echartsOption';

// Only the parts these charts draw, so the rest of ECharts stays out of the bundle.
registerChartParts([
  BarChart,
  LineChart,
  GridComponent,
  ToolboxComponent,
  DataZoomSliderComponent,
  CanvasRenderer,
]);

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
  // The same widths the option gives ECharts, so the outline hugs the bars.
  const minBarWidth = scrolls(count) && plot.view.showAll ? 0 : undefined;
  const bars = barsInColumn(plot.kind, plot.series);
  const half = columnBarsWidth(column, bars, plot.barMaxWidth, minBarWidth) / 2;
  return { index, x: middle, left: middle - half, right: middle + half, top: high, bottom };
}

function EChartsPlot(props: PlotProps) {
  const {
    kind,
    categories,
    showColumnLabel,
    series,
    label,
    height,
    formatValue,
    barRadius,
    barMaxWidth,
    filter,
    view,
  } = props;
  const { t } = useTranslation();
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
    instance.on('datazoom', () => {
      const [zoom] = (instance.getOption().dataZoom ?? []) as { startValue?: number }[];
      if (zoom?.startValue !== undefined) {
        latest.current.onView({ first: zoom.startValue, showAll: false });
      }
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
  const showAll = view.showAll;
  const viewLabel = t(showAll ? 'common.chart.scroll' : 'common.chart.showAll');
  // The window moves inside ECharts, so a scroll does not redraw; a redraw keeps the window.
  useEffect(() => {
    chart.current?.setOption(
      buildEChartsOption(
        {
          kind,
          categories,
          showColumnLabel,
          series,
          formatValue,
          barRadius,
          barMaxWidth,
          filterLabel,
          first: latest.current.view.first,
          showAll,
          viewLabel,
        },
        readChartPalette(),
        () => latest.current.filter?.onOpen(),
        () => {
          const current = latest.current.view;
          latest.current.onView({ ...current, showAll: !current.showAll });
        },
      ),
      { notMerge: true },
    );
  }, [
    kind,
    categories,
    showColumnLabel,
    series,
    formatValue,
    barRadius,
    barMaxWidth,
    filterLabel,
    showAll,
    viewLabel,
  ]);

  const plotHeight = height + (scrolls(categories.length) && !showAll ? SCROLL_BAR_SPACE : 0);
  return (
    <div
      ref={host}
      role="img"
      aria-label={label}
      style={{ height: plotHeight }}
      className="w-full"
    />
  );
}

/**
 * Draws the chart once more, apart from the page, into a PNG or an SVG. The SVG renderer and the
 * legend load with the first image, so the chart on the page does not carry them.
 */
const exportEChartsImage: ChartImageExport = async ({ width, height, options, ...chart }) => {
  const { SVGRenderer } = await import('echarts/renderers');
  const { LegendComponent } = await import('echarts/components');
  registerChartParts([SVGRenderer, LegendComponent]);
  const option = buildEChartsImageOption(
    { ...chart, background: options.background, legend: options.legend },
    readChartPalette(),
  );
  const size = { width, height: height + (options.legend ? IMAGE_LEGEND_SPACE : 0) };
  const instance =
    options.format === 'svg'
      ? init(null, undefined, { renderer: 'svg', ssr: true, ...size })
      : init(document.createElement('div'), undefined, { renderer: 'canvas', ...size });
  try {
    instance.setOption(option);
    return options.format === 'svg'
      ? 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(instance.renderToSVGString())
      : instance.getDataURL({
          type: 'png',
          pixelRatio: options.pixelRatio,
          backgroundColor: options.background === 'white' ? '#ffffff' : 'transparent',
        });
  } finally {
    instance.dispose();
  }
};

/** A chart drawn with Apache ECharts. */
export function EChartsChart(props: ChartProps) {
  return <ChartFrame {...props} plot={EChartsPlot} exportImage={exportEChartsImage} />;
}
