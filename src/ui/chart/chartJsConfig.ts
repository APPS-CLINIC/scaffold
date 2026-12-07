import type { ChartData, ChartOptions, Plugin } from 'chart.js';
import { FILTER_ICON_PATH, MAX_COLUMNS_WITH_POINTS, seriesLayout } from './chartModel';
import type { ChartPalette, ChartProps } from './chartModel';

export type ChartJsConfigInput = Pick<
  ChartProps,
  'kind' | 'categories' | 'series' | 'formatValue'
> & {
  /** Leaves room above the plot for the filter icon. */
  hasFilter: boolean;
};

export interface ChartJsConfig {
  type: 'bar' | 'line';
  data: ChartData<'bar' | 'line', number[], string>;
  options: ChartOptions<'bar' | 'line'>;
}

/** Chart.js settings for a chart; a pure function, so it is tested without a canvas. */
export function buildChartJsConfig(
  { kind, categories, series, formatValue, hasFilter }: ChartJsConfigInput,
  palette: ChartPalette,
): ChartJsConfig {
  const stacked = kind === 'stackedBar' || kind === 'barLine';
  const font = { family: palette.fontFamily };
  return {
    type: kind === 'line' ? 'line' : 'bar',
    data: {
      labels: [...categories],
      datasets: series.map((item, index) => {
        const layout = seriesLayout(kind, index, series.length);
        return {
          type: layout.type,
          label: item.name,
          data: [...item.values],
          backgroundColor: item.color,
          borderColor: item.color,
          ...(layout.type === 'bar'
            ? { maxBarThickness: 32, order: 1 }
            : {
                borderWidth: 2,
                pointRadius: categories.length <= MAX_COLUMNS_WITH_POINTS ? 3 : 0,
                // A lower order is drawn on top of the bars.
                order: 0,
              }),
          ...(layout.stacked ? { stack: 'total' } : {}),
        };
      }),
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      animation: { duration: 300 },
      // The values of a column show after a click on it, not on hover, and hide when the pointer
      // leaves the chart.
      events: ['click', 'mouseout'],
      interaction: { mode: 'index', intersect: false },
      layout: { padding: { top: hasFilter ? 32 : 8, right: 8 } },
      plugins: {
        legend: {
          position: 'bottom',
          labels: { color: palette.muted, font, boxWidth: 12, boxHeight: 12 },
        },
        tooltip: {
          callbacks: {
            label: (context) =>
              `${context.dataset.label ?? ''}: ${formatValue(context.parsed.y ?? 0)}`,
          },
        },
      },
      scales: {
        x: {
          stacked,
          ticks: { color: palette.muted, font },
          grid: { display: false },
          border: { color: palette.axisLine },
        },
        y: {
          stacked,
          beginAtZero: true,
          ticks: { color: palette.muted, font, callback: (value) => formatValue(Number(value)) },
          grid: { color: palette.gridLine },
          border: { display: false },
        },
      },
    },
  };
}

export const FILTER_ICON_SIZE = 18;
const FILTER_ICON_MARGIN = 8;

/** Where the filter icon sits on a canvas of the given width, in CSS pixels. */
export function filterIconBox(chartWidth: number) {
  return { x: chartWidth - FILTER_ICON_SIZE - FILTER_ICON_MARGIN, y: 6, size: FILTER_ICON_SIZE };
}

export function hitsFilterIcon(chartWidth: number, x: number, y: number): boolean {
  const box = filterIconBox(chartWidth);
  return x >= box.x && x <= box.x + box.size && y >= box.y && y <= box.y + box.size;
}

/**
 * Chart.js has no toolbox, so a plugin draws the icon on the canvas and reacts to a click on it.
 * `read` is called on every draw and event, so the plugin itself never changes.
 */
export function filterIconPlugin(
  read: () => { onOpen: (() => void) | undefined; color: string },
): Plugin<'bar' | 'line'> {
  // The chart ignores pointer moves, so a listener on the canvas sets the pointer over the icon.
  const pointers = new WeakMap<object, (event: MouseEvent) => void>();
  return {
    id: 'filterIcon',
    afterInit(chart) {
      const canvas = chart.canvas;
      const move = (event: MouseEvent) => {
        const rect = canvas.getBoundingClientRect();
        const hit =
          read().onOpen !== undefined &&
          hitsFilterIcon(chart.width, event.clientX - rect.left, event.clientY - rect.top);
        canvas.style.cursor = hit ? 'pointer' : '';
      };
      canvas.addEventListener('mousemove', move);
      pointers.set(chart, move);
    },
    // The chart has no canvas any more once it is destroyed.
    beforeDestroy(chart) {
      const move = pointers.get(chart);
      if (move) chart.canvas.removeEventListener('mousemove', move);
    },
    afterDraw(chart) {
      if (!read().onOpen) return;
      const box = filterIconBox(chart.width);
      const { ctx } = chart;
      ctx.save();
      ctx.translate(box.x, box.y);
      ctx.scale(box.size / 24, box.size / 24);
      ctx.fillStyle = read().color;
      ctx.fill(new Path2D(FILTER_ICON_PATH));
      ctx.restore();
    },
    afterEvent(chart, { event }) {
      const { onOpen } = read();
      if (!onOpen || event.x === null || event.y === null) return;
      if (event.type === 'click' && hitsFilterIcon(chart.width, event.x, event.y)) onOpen();
    },
  };
}
