import {
  forwardRef,
  useCallback,
  useEffect,
  useId,
  useImperativeHandle,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';
import type { KeyboardEvent, ReactNode } from 'react';
import { init, use as registerChartParts } from 'echarts/core';
import type { ECharts } from 'echarts/core';
import { BarChart, LineChart } from 'echarts/charts';
import {
  DataZoomInsideComponent,
  DataZoomSliderComponent,
  GridComponent,
  LegendPlainComponent,
  MarkLineComponent,
  TitleComponent,
  TooltipComponent,
} from 'echarts/components';
import { CanvasRenderer } from 'echarts/renderers';
import { cx } from '../cx';
import { buildColumnChartOption, clampWindowStart, columnTop, scrolls } from './columnChart.option';
import type {
  ColumnChartOptionInput,
  ColumnChartPalette,
  ColumnChartSeries,
  ColumnChartSnapshot,
  HiddenSeriesMode,
} from './columnChart.option';

// Only the parts this chart draws, so the rest of ECharts stays out of the bundle.
registerChartParts([
  BarChart,
  LineChart,
  GridComponent,
  TooltipComponent,
  MarkLineComponent,
  DataZoomInsideComponent,
  DataZoomSliderComponent,
  TitleComponent,
  LegendPlainComponent,
  CanvasRenderer,
]);

export const DEFAULT_MAX_VISIBLE_COLUMNS = 60;

export interface ColumnChartProps {
  /** Column labels, one per column. */
  categories: readonly string[];
  series: readonly ColumnChartSeries[];
  /** Defaults to `keep`: hiding a bar leaves the bars above it where they were. */
  hiddenSeries?: HiddenSeriesMode;
  valueAxisName?: string;
  /** Value axis labels. Keep it stable (memoised): a new function redraws the chart. */
  formatValue: (value: number) => string;
  maxVisibleColumns?: number;
  selectedIndex: number | null;
  /** A click on a column, the arrow keys, Home and End select; Escape clears. */
  onSelectedIndexChange: (index: number | null) => void;
  /** Content of the callout above the selected column. */
  renderSelection?: (index: number) => ReactNode;
  /** The chart's accessible name. */
  label: string;
  /** Read after the name, such as how to use the keyboard. */
  description?: string;
  height?: number;
  /** `svg` where there is no canvas, such as jsdom. */
  renderer?: 'canvas' | 'svg';
  className?: string;
}

export interface ColumnChartPictureOptions extends ColumnChartSnapshot {
  width?: number;
  height?: number;
}

export interface ColumnChartHandle {
  /** Every column with a title and a legend, as a PNG data URL. */
  toPng: (options: ColumnChartPictureOptions) => string;
}

interface Anchor {
  x: number;
  y: number;
}

function readPalette(element: HTMLElement): ColumnChartPalette {
  const style = getComputedStyle(element);
  const value = (name: string, fallback: string) => style.getPropertyValue(name).trim() || fallback;
  return {
    text: value('--text', '#333333'),
    muted: value('--muted', '#687280'),
    gridLine: value('--border-subtle', '#eef1f4'),
    axisLine: value('--border', '#e1e5ea'),
    surface: value('--surface', '#ffffff'),
    accent: value('--accent', '#262d62'),
    // A canvas does not inherit CSS fonts, so the page's font is passed on.
    fontFamily: style.fontFamily || 'sans-serif',
  };
}

/** Columns of stacked bars and lines with a scrollbar past `maxVisibleColumns`. */
export const ColumnChart = forwardRef<ColumnChartHandle, ColumnChartProps>(function ColumnChart(
  {
    categories,
    series,
    hiddenSeries = 'keep',
    valueAxisName,
    formatValue,
    maxVisibleColumns = DEFAULT_MAX_VISIBLE_COLUMNS,
    selectedIndex,
    onSelectedIndexChange,
    renderSelection,
    label,
    description,
    height = 320,
    renderer = 'canvas',
    className,
  },
  ref,
) {
  const descriptionId = useId();
  const root = useRef<HTMLDivElement>(null);
  const host = useRef<HTMLDivElement>(null);
  const chartRef = useRef<ECharts | null>(null);
  const palette = useRef<ColumnChartPalette | null>(null);
  const windowStart = useRef(0);
  const shownCategories = useRef(categories);
  const [anchor, setAnchor] = useState<Anchor | null>(null);

  const optionInput = (): ColumnChartOptionInput => ({
    categories,
    series,
    hiddenSeries,
    valueAxisName,
    formatValue,
    maxVisibleColumns,
    windowStart: windowStart.current,
    selectedIndex,
    palette: palette.current ?? readPalette(root.current ?? document.body),
  });
  const hasSelection = renderSelection != null;
  const latest = useRef({ optionInput, onSelectedIndexChange, hasSelection });
  useLayoutEffect(() => {
    latest.current = { optionInput, onSelectedIndexChange, hasSelection };
  });

  const updateAnchor = useCallback(() => {
    const chart = chartRef.current;
    const input = latest.current.optionInput();
    const index = input.selectedIndex;
    const top = index == null ? null : columnTop(input.series, input.hiddenSeries, index);
    let next: Anchor | null = null;
    if (chart && index != null && top != null && latest.current.hasSelection) {
      const [x, y] = chart.convertToPixel({ gridIndex: 0 }, [index, top]) as [number, number];
      const [, base] = chart.convertToPixel({ gridIndex: 0 }, [index, 0]) as [number, number];
      // A column scrolled out of the window has no callout until it is back.
      if (chart.containPixel('grid', [x, base - 1])) next = { x, y };
    }
    setAnchor((current) =>
      next && current && next.x === current.x && next.y === current.y ? current : next,
    );
  }, []);

  useEffect(() => {
    const element = host.current;
    if (!element || !root.current) return;
    palette.current = readPalette(root.current);
    const chart = init(element, null, {
      renderer,
      height,
      width: element.clientWidth || undefined,
    });
    chartRef.current = chart;
    const zr = chart.getZr();
    const columnAt = (x: number, y: number): number | null => {
      if (!chart.containPixel('grid', [x, y])) return null;
      const [index] = chart.convertFromPixel({ gridIndex: 0 }, [x, y]) as [number, number];
      const count = latest.current.optionInput().categories.length;
      const column = Math.max(0, Math.round(index));
      return Number.isFinite(index) && column < count ? column : null;
    };
    // The whole column answers, not only its bars: a thin or empty bar is hard to hit.
    zr.on('click', (event) => {
      const index = columnAt(event.offsetX, event.offsetY);
      if (index != null) latest.current.onSelectedIndexChange(index);
    });
    zr.on('mousemove', (event) => {
      if (columnAt(event.offsetX, event.offsetY) != null) zr.setCursorStyle('pointer');
    });
    chart.on('datazoom', () => {
      const zoom = (chart.getOption().dataZoom as { startValue?: number }[] | undefined)?.[0];
      if (typeof zoom?.startValue === 'number') windowStart.current = zoom.startValue;
      updateAnchor();
    });
    const observer =
      typeof ResizeObserver === 'undefined'
        ? null
        : new ResizeObserver(() => {
            chart.resize({ width: element.clientWidth || undefined, height });
            updateAnchor();
          });
    observer?.observe(element);
    return () => {
      observer?.disconnect();
      chart.dispose();
      chartRef.current = null;
    };
  }, [renderer, height, updateAnchor]);

  useEffect(() => {
    const chart = chartRef.current;
    if (!chart) return;
    if (shownCategories.current !== categories) {
      shownCategories.current = categories;
      windowStart.current = 0;
    }
    windowStart.current = clampWindowStart(
      windowStart.current,
      categories.length,
      maxVisibleColumns,
    );
    chart.setOption(buildColumnChartOption(latest.current.optionInput()), {
      replaceMerge: ['series', 'dataZoom'],
    });
    updateAnchor();
  }, [
    categories,
    series,
    hiddenSeries,
    valueAxisName,
    formatValue,
    maxVisibleColumns,
    selectedIndex,
    hasSelection,
    renderer,
    height,
    updateAnchor,
  ]);

  useImperativeHandle(
    ref,
    () => ({
      toPng: ({ width = 1600, height: pictureHeight = 600, ...snapshot }) => {
        const input = latest.current.optionInput();
        const picture = init(document.createElement('div'), null, {
          renderer: 'canvas',
          width,
          height: pictureHeight,
        });
        try {
          picture.setOption(buildColumnChartOption({ ...input, snapshot }));
          return picture.getDataURL({
            type: 'png',
            pixelRatio: 2,
            backgroundColor: input.palette.surface,
          });
        } finally {
          picture.dispose();
        }
      },
    }),
    [],
  );

  /** Moves the window just enough to show the column. */
  const reveal = (index: number) => {
    const chart = chartRef.current;
    const start = windowStart.current;
    if (!chart || !scrolls(categories.length, maxVisibleColumns)) return;
    const next =
      index < start
        ? index
        : index >= start + maxVisibleColumns
          ? index - maxVisibleColumns + 1
          : start;
    if (next === start) return;
    windowStart.current = next;
    chart.dispatchAction({
      type: 'dataZoom',
      startValue: next,
      endValue: next + maxVisibleColumns - 1,
    });
  };

  const focusRoot = useCallback(() => root.current?.focus(), []);

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const count = categories.length;
    if (event.key === 'Escape') {
      if (selectedIndex == null) return;
      event.preventDefault();
      onSelectedIndexChange(null);
      root.current?.focus();
      return;
    }
    // Keys pressed inside the callout, such as on its close button, stay there.
    if (event.target !== event.currentTarget || count === 0) return;
    const first = windowStart.current;
    const targets: Record<string, number> = {
      ArrowRight: selectedIndex == null ? first : Math.min(count - 1, selectedIndex + 1),
      ArrowLeft: selectedIndex == null ? first : Math.max(0, selectedIndex - 1),
      Home: 0,
      End: count - 1,
      Enter: selectedIndex ?? first,
      ' ': selectedIndex ?? first,
    };
    const next = targets[event.key];
    if (next === undefined) return;
    event.preventDefault();
    reveal(next);
    onSelectedIndexChange(next);
  };

  return (
    <div
      ref={root}
      role="group"
      aria-label={label}
      aria-describedby={description ? descriptionId : undefined}
      tabIndex={0}
      onKeyDown={onKeyDown}
      className={cx(
        'relative min-w-0 rounded outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus)]',
        className,
      )}
    >
      <div ref={host} style={{ height }} aria-hidden="true" />
      {description ? (
        <p id={descriptionId} className="sr-only">
          {description}
        </p>
      ) : null}
      {anchor && selectedIndex != null && renderSelection ? (
        <ColumnCallout anchor={anchor} returnFocus={focusRoot}>
          {renderSelection(selectedIndex)}
        </ColumnCallout>
      ) : null}
    </div>
  );
});

interface CalloutPlace {
  left: number;
  top: number;
}

const CALLOUT_GAP = 12;

/**
 * A card above the anchor with a notch pointing down at it. The card stays inside the chart's
 * width and may reach over what is above the chart; the notch stays on the column.
 */
function ColumnCallout({
  anchor,
  returnFocus,
  children,
}: {
  anchor: Anchor;
  /** Called when the card closes with the focus inside it. Keep it stable. */
  returnFocus: () => void;
  children: ReactNode;
}) {
  const card = useRef<HTMLDivElement>(null);
  const [place, setPlace] = useState<CalloutPlace | null>(null);
  useLayoutEffect(() => {
    const element = card.current;
    return () => {
      if (element?.contains(document.activeElement)) returnFocus();
    };
  }, [returnFocus]);
  useLayoutEffect(() => {
    const element = card.current;
    const container = element?.parentElement;
    if (!element || !container) return;
    const maxLeft = Math.max(0, container.clientWidth - element.offsetWidth);
    const next = {
      left: Math.min(Math.max(anchor.x - element.offsetWidth / 2, 0), maxLeft),
      top: anchor.y - CALLOUT_GAP - element.offsetHeight,
    };
    setPlace((current) =>
      current && current.left === next.left && current.top === next.top ? current : next,
    );
  }, [anchor.x, anchor.y, children]);

  return (
    <>
      <div
        ref={card}
        className="absolute z-20 rounded border border-[var(--border)] bg-[var(--surface)] shadow-lg"
        style={
          place ? { left: place.left, top: place.top } : { left: 0, top: 0, visibility: 'hidden' }
        }
      >
        {children}
      </div>
      {place ? (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute z-30 h-3 w-3 rotate-45 border-b border-r border-[var(--border)] bg-[var(--surface)]"
          style={{ left: anchor.x - 6, top: anchor.y - CALLOUT_GAP - 6 }}
        />
      ) : null}
    </>
  );
}
