import type { Ref } from 'react';

/**
 * Bars side by side, one stack of bars, lines, or stacked bars under lines: the first series and
 * any series marked `line`.
 */
export type ChartKind = 'bar' | 'stackedBar' | 'line' | 'barLine';

export interface ChartSeries {
  id: string;
  name: string;
  values: readonly number[];
  /** A CSS colour value; a canvas cannot read CSS variables. */
  color: string;
  /** Not drawn. The bars above a hidden bar in a stack drop into its place. */
  hidden?: boolean;
  /** In stacked bars under lines (`barLine`), a line too, besides the first series. */
  line?: boolean;
}

export interface ChartFilterAction {
  /** The icon's tooltip and accessible name. */
  label: string;
  onOpen: () => void;
}

/** The same props for every chart library, so a screen does not depend on one of them. */
export interface ChartProps {
  kind: ChartKind;
  /** One label per column, in order. */
  categories: readonly string[];
  /**
   * Which columns show their label under the plot; the axis picks them itself without it. Keep
   * it stable: a new function redraws the chart.
   */
  showColumnLabel?: (index: number) => boolean;
  /** The name of the column axis, under its end, such as "Period". */
  categoryAxisName?: string;
  series: readonly ChartSeries[];
  /** The chart's accessible name. */
  label: string;
  /** Of the plot, in pixels; the width follows the container. */
  height: number;
  /** Value axis numbers. Keep it stable: a new function redraws the chart. */
  formatValue: (value: number) => string;
  /** The unit of every value, such as a currency code: above the value axis and after amounts. */
  unit?: string;
  /**
   * Rounds the top corners of every bar, in pixels. A bar is never rounded more than half its
   * width, so a large value gives round caps.
   */
  barRadius?: number;
  /**
   * The widest a bar gets, in pixels: a few columns get slim bars with wider gaps instead of
   * blocks. 80 by default.
   */
  barMaxWidth?: number;
  /** One heading per column, such as its date. With it, a click on a column shows its values. */
  columnTitles?: readonly string[];
  /** The amounts a click on a column shows; `formatValue` by default. */
  formatAmount?: (value: number) => string;
  /** Draws a filter icon in the chart's top right corner; a click on it calls `onOpen`. */
  filter?: ChartFilterAction;
  /** With a file name, the chart can be saved as an image. */
  exportFileName?: string;
  /**
   * Whether the chart shows its own link to save an image, above the plot. Without it the page
   * offers the image elsewhere and opens it through the handle in `ref`.
   */
  imageLink?: boolean;
  /** Opens the image dialog from outside the chart. */
  ref?: Ref<ChartHandle>;
  className?: string;
}

/** What a page can ask of a chart it holds. */
export interface ChartHandle {
  /** Opens the dialog that saves the chart as an image; nothing without `exportFileName`. */
  openImageDialog: () => void;
}

/** What an image of a chart holds and how it is saved. */
export interface ChartImageOptions {
  format: 'png' | 'svg';
  background: 'transparent' | 'white';
  /** Pixels for every CSS pixel of a PNG; an SVG scales without losing sharpness. */
  pixelRatio: 1 | 2 | 3;
  /** The columns in view while the plot scrolls, or all of them. */
  columns: 'view' | 'all';
  /** The names of the series and the unit above the plot. */
  legend: boolean;
}

/** What the image dialog offers first: a sharp PNG of the columns in view on white, with a legend. */
export const DEFAULT_CHART_IMAGE_OPTIONS: ChartImageOptions = {
  format: 'png',
  background: 'white',
  pixelRatio: 2,
  columns: 'view',
  legend: true,
};

/** A chart to draw into an image, apart from the one on the page. */
export type ChartImageRequest = Pick<
  ChartProps,
  | 'kind'
  | 'categories'
  | 'showColumnLabel'
  | 'series'
  | 'formatValue'
  | 'unit'
  | 'barRadius'
  | 'barMaxWidth'
> & {
  /** Of the image, in CSS pixels. */
  width: number;
  height: number;
  options: ChartImageOptions;
};

/** Draws a chart into an image with one library and returns the image as a data URL. */
export type ChartImageExport = (request: ChartImageRequest) => Promise<string>;

/** A clicked column, in CSS pixels from the plot's top left corner. */
export interface ColumnHit {
  index: number;
  /** The middle of the column. */
  x: number;
  /** Where the column's bars start and end; close around `x` when it has points only. */
  left: number;
  right: number;
  /** The highest drawn value of the column. */
  top: number;
  /** The value axis' zero. */
  bottom: number;
}

/** The columns in view above `MAX_VISIBLE_COLUMNS`: a window from `first`, or all of them. */
export interface ColumnView {
  first: number;
  showAll: boolean;
}

/** What a library draws: the plot alone, inside the shared frame. */
export type PlotProps = Pick<
  ChartProps,
  | 'kind'
  | 'categories'
  | 'showColumnLabel'
  | 'series'
  | 'label'
  | 'height'
  | 'formatValue'
  | 'barRadius'
  | 'barMaxWidth'
  | 'filter'
> & {
  /** Called on a click on a column with something drawn in it. Read when called. */
  onColumn: (hit: ColumnHit) => void;
  /** The columns in view when there are more than `MAX_VISIBLE_COLUMNS`. */
  view: ColumnView;
  /** Called after the plot is scrolled or shows all its columns or a window again. Read when called. */
  onView: (view: ColumnView) => void;
};

export interface ChartPalette {
  text: string;
  muted: string;
  gridLine: string;
  axisLine: string;
  fontFamily: string;
}

export interface SeriesLayout {
  type: 'bar' | 'line';
  stacked: boolean;
}

/** How one series, at `index` among the chart's series, is drawn in a chart of the given kind. */
export function seriesLayout(
  kind: ChartKind,
  series: Pick<ChartSeries, 'line'> | undefined,
  index: number,
): SeriesLayout {
  if (kind === 'line') return { type: 'line', stacked: false };
  if (kind === 'barLine' && (index === 0 || series?.line)) return { type: 'line', stacked: false };
  return { type: 'bar', stacked: kind !== 'bar' };
}

/**
 * Where a clicked column is outlined: the top of its visible bars, or its highest visible point
 * when no bar is drawn. Lines above the bars stay outside the outline. Null when nothing is
 * drawn there.
 */
export function columnTop(
  kind: ChartKind,
  series: readonly ChartSeries[],
  index: number,
): number | null {
  let stack = 0;
  let bars: number | null = null;
  let points: number | null = null;
  series.forEach((item, position) => {
    if (item.hidden) return;
    const layout = seriesLayout(kind, item, position);
    const value = item.values[index] ?? 0;
    if (layout.type === 'line') {
      points = Math.max(points ?? 0, value);
      return;
    }
    if (layout.stacked) stack += value;
    bars = Math.max(bars ?? 0, layout.stacked ? stack : value);
  });
  return bars ?? points;
}

/** In pixels, unless a chart sets its own; a few columns keep their bars from growing into blocks. */
export const MAX_BAR_WIDTH = 80;

/** In pixels: a full window of sixty columns still gets bars this wide. */
export const MIN_BAR_WIDTH = 8;

/** The part of a column its bars take; the rest is the gap to the next column. */
export const BAR_COLUMN_SHARE = 0.6;

/** Between bars side by side in one column, as a part of a bar's width. */
export const BAR_GAP = 0.3;

/** Bars side by side in a column: one for a stack, one for each visible bar otherwise. */
export function barsInColumn(kind: ChartKind, series: readonly ChartSeries[]): number {
  const bars = series
    .map((item, index) => ({ item, layout: seriesLayout(kind, item, index) }))
    .filter(({ item, layout }) => !item.hidden && layout.type === 'bar');
  return bars.some(({ layout }) => layout.stacked) ? 1 : bars.length;
}

/** Half the width of a column of points only. */
export const POINT_COLUMN_HALF_WIDTH = 4;

/**
 * How wide a column's bars are together, in pixels, as the chart draws them. `minBarWidth` is 0
 * when all of more than sixty columns are shown at once, so their bars stay apart.
 */
export function columnBarsWidth(
  columnWidth: number,
  bars: number,
  maxBarWidth = MAX_BAR_WIDTH,
  minBarWidth = MIN_BAR_WIDTH,
): number {
  if (bars === 0) return 2 * POINT_COLUMN_HALF_WIDTH;
  const bar = Math.max(
    minBarWidth,
    Math.min(maxBarWidth, (columnWidth * BAR_COLUMN_SHARE) / (bars + BAR_GAP * (bars - 1))),
  );
  return bars * bar + BAR_GAP * bar * (bars - 1);
}

/** Above this many columns a plot that can scroll shows this many at a time. */
export const MAX_VISIBLE_COLUMNS = 60;

/** Room under the plot for the scroll bar, in pixels. */
export const SCROLL_BAR_SPACE = 16;

/** Whether a plot of this many columns has more than one window of them. */
export function scrolls(count: number): boolean {
  return count > MAX_VISIBLE_COLUMNS;
}

/** The first column in view, kept so that a full window of columns stays in view. */
export function firstInView(count: number, first: number): number {
  return Math.min(Math.max(0, Math.round(first)), Math.max(0, count - MAX_VISIBLE_COLUMNS));
}

/** The columns an image holds: the window in view while the plot scrolls, or all of them. */
export function columnsInImage(
  {
    categories,
    series,
    showColumnLabel,
  }: Pick<ChartImageRequest, 'categories' | 'series' | 'showColumnLabel'>,
  view: ColumnView,
  columns: ChartImageOptions['columns'],
): Pick<ChartImageRequest, 'categories' | 'series' | 'showColumnLabel'> {
  if (columns === 'all' || view.showAll || !scrolls(categories.length)) {
    return { categories, series, showColumnLabel };
  }
  const first = firstInView(categories.length, view.first);
  const end = first + MAX_VISIBLE_COLUMNS;
  return {
    categories: categories.slice(first, end),
    series: series.map((item) => ({ ...item, values: item.values.slice(first, end) })),
    showColumnLabel: showColumnLabel && ((index) => showColumnLabel(index + first)),
  };
}

/** A funnel in a 24 × 24 box, the same in both libraries. */
export const FILTER_ICON_PATH = 'M3 4h18l-7 8.5V19l-4 2v-8.5z';

/** Text, grid and axis colours come from the CSS variables, and the font from the page. */
export function readChartPalette(element: Element = document.body): ChartPalette {
  const style = getComputedStyle(element);
  const value = (name: string, fallback: string) => style.getPropertyValue(name).trim() || fallback;
  return {
    text: value('--text', '#333333'),
    muted: value('--muted', '#687280'),
    gridLine: value('--border-subtle', '#eef1f4'),
    axisLine: value('--border', '#e1e5ea'),
    // A canvas does not inherit CSS fonts.
    fontFamily: style.fontFamily || 'sans-serif',
  };
}
