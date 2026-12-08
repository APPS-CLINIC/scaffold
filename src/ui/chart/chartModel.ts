/** Bars side by side, one stack of bars, lines, or stacked bars with the last series as a line. */
export type ChartKind = 'bar' | 'stackedBar' | 'line' | 'barLine';

export interface ChartSeries {
  id: string;
  name: string;
  values: readonly number[];
  /** A CSS colour value; a canvas cannot read CSS variables. */
  color: string;
  /** Not drawn. A hidden bar in a stack still holds up the bars above it. */
  hidden?: boolean;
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
  series: readonly ChartSeries[];
  /** The chart's accessible name. */
  label: string;
  /** Of the plot, in pixels; the width follows the container. */
  height: number;
  /** Value axis numbers. Keep it stable: a new function redraws the chart. */
  formatValue: (value: number) => string;
  /** The unit of every value, such as a currency code: above the value axis and after amounts. */
  unit?: string;
  /** One heading per column, such as its date. With it, a click on a column shows its values. */
  columnTitles?: readonly string[];
  /** The amounts a click on a column shows; `formatValue` by default. */
  formatAmount?: (value: number) => string;
  /** Draws a filter icon in the chart's top right corner; a click on it calls `onOpen`. */
  filter?: ChartFilterAction;
  className?: string;
}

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
  'kind' | 'categories' | 'series' | 'label' | 'height' | 'formatValue' | 'filter'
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

/** How one series is drawn in a chart of the given kind. */
export function seriesLayout(kind: ChartKind, index: number, count: number): SeriesLayout {
  if (kind === 'line') return { type: 'line', stacked: false };
  if (kind === 'barLine' && index === count - 1) return { type: 'line', stacked: false };
  return { type: 'bar', stacked: kind !== 'bar' };
}

/**
 * The highest value drawn in a column: the top of its visible bars or its highest visible point.
 * Null when nothing is drawn there.
 */
export function columnTop(
  kind: ChartKind,
  series: readonly ChartSeries[],
  index: number,
): number | null {
  let stack = 0;
  let top: number | null = null;
  series.forEach((item, position) => {
    const layout = seriesLayout(kind, position, series.length);
    const value = item.values[index] ?? 0;
    if (layout.type === 'bar' && layout.stacked) stack += value;
    if (item.hidden) return;
    const height = layout.type === 'bar' && layout.stacked ? stack : value;
    top = Math.max(top ?? 0, height);
  });
  return top;
}

/** In pixels; a column of few days keeps slim bars. */
export const MAX_BAR_WIDTH = 32;

/** Bars side by side in a column: one for a stack, one for each visible bar otherwise. */
export function barsInColumn(kind: ChartKind, series: readonly ChartSeries[]): number {
  const bars = series
    .map((item, index) => ({ item, layout: seriesLayout(kind, index, series.length) }))
    .filter(({ item, layout }) => !item.hidden && layout.type === 'bar');
  return bars.some(({ layout }) => layout.stacked) ? 1 : bars.length;
}

/** Half the width of a column of points only. */
export const POINT_COLUMN_HALF_WIDTH = 4;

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

/** Points are drawn on a line only while they stay apart. */
export const MAX_COLUMNS_WITH_POINTS = 31;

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
