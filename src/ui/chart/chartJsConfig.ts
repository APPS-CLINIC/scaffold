import type { ChartData, ChartOptions, Plugin } from 'chart.js';
import {
  FILTER_ICON_PATH,
  MAX_BAR_WIDTH,
  POINT_COLUMN_HALF_WIDTH,
  MAX_COLUMNS_WITH_POINTS,
  seriesLayout,
} from './chartModel';
import type { ChartPalette, ChartProps, ColumnHit } from './chartModel';

/** The colour of a hidden bar that still holds up the bars stacked on it. */
const HIDDEN_COLOR = 'transparent';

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
        // A hidden bar stays in its stack, unpainted, so the bars above it keep their place.
        // Anything else hidden is left out, and the bars beside it take its room.
        const color = item.hidden ? HIDDEN_COLOR : item.color;
        return {
          type: layout.type,
          label: item.name,
          data: [...item.values],
          backgroundColor: color,
          borderColor: color,
          hoverBackgroundColor: color,
          ...(item.hidden && !layout.stacked ? { hidden: true } : {}),
          ...(layout.type === 'bar'
            ? { maxBarThickness: MAX_BAR_WIDTH, order: 1 }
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
      // Only a click does something: on the filter icon or on a column.
      events: ['click'],
      layout: { padding: { top: hasFilter ? 32 : 8, right: 8 } },
      plugins: {
        // The series checkboxes and the values of a column are drawn around the plot, in the page.
        legend: { display: false },
        tooltip: { enabled: false },
      },
      scales: {
        x: {
          stacked,
          ticks: {
            color: palette.muted,
            font,
            maxRotation: 0,
            autoSkipPadding: 12,
            // A label may hold a line break, such as the year under the day.
            callback(value) {
              return this.getLabelForValue(Number(value)).split('\n');
            },
          },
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

export interface ChartClicks {
  /** Draws the filter icon and opens the filters on a click on it. */
  onOpen: (() => void) | undefined;
  /** The icon's colour. */
  color: string;
  /** The highest drawn value of a column, or null when nothing is drawn there. */
  topOf: (index: number) => number | null;
  onColumn: (hit: ColumnHit) => void;
}

/**
 * Chart.js has no toolbox, so a plugin draws the filter icon on the canvas and reports clicks on
 * it and on the columns. `read` is called on every draw and event, so the plugin never changes.
 */
export function chartClicksPlugin(read: () => ChartClicks): Plugin<'bar' | 'line'> {
  // The chart ignores pointer moves, so a listener on the canvas sets the pointer over the icon.
  const pointers = new WeakMap<object, (event: MouseEvent) => void>();
  return {
    id: 'chartClicks',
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
      const { x, y } = event;
      if (event.type !== 'click' || x === null || y === null) return;
      const { onOpen, topOf, onColumn } = read();
      if (onOpen && hitsFilterIcon(chart.width, x, y)) {
        onOpen();
        return;
      }
      const { chartArea: area, scales } = chart;
      const count = chart.data.labels?.length ?? 0;
      const xScale = scales.x;
      const yScale = scales.y;
      if (!xScale || !yScale || count === 0) return;
      if (x < area.left || x > area.right || y < area.top || y > area.bottom) return;
      // The whole column answers, not only its bars: a thin or empty bar is hard to hit.
      const index = Math.min(count - 1, Math.max(0, Math.round(xScale.getValueForPixel(x) ?? 0)));
      const top = topOf(index);
      if (top === null) return;
      const middle = xScale.getPixelForValue(index);
      // Where the column's painted bars are laid out.
      const edges = chart.data.datasets.flatMap((dataset, position) => {
        const element = chart.getDatasetMeta(position).data[index];
        const painted =
          chart.isDatasetVisible(position) && dataset.backgroundColor !== HIDDEN_COLOR;
        if (dataset.type !== 'bar' || !painted || !element) return [];
        const { x: center, width } = element.getProps(['x', 'width'], true) as {
          x: number;
          width: number;
        };
        return [center - width / 2, center + width / 2];
      });
      onColumn({
        index,
        x: middle,
        left: edges.length ? Math.min(...edges) : middle - POINT_COLUMN_HALF_WIDTH,
        right: edges.length ? Math.max(...edges) : middle + POINT_COLUMN_HALF_WIDTH,
        top: yScale.getPixelForValue(top),
        bottom: yScale.getPixelForValue(0),
      });
    },
  };
}
