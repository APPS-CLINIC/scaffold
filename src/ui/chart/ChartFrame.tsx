import { useCallback, useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { ComponentType, KeyboardEvent, ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Download } from 'ing-react-icons';
import { cx } from '../cx';
import { useCustomIcon } from '../icon/useCustomIcon';
import { ChartImageDialog } from './ChartImageDialog';
import {
  DEFAULT_CHART_IMAGE_OPTIONS,
  columnsInImage,
  firstInView,
  scrolls,
  seriesLayout,
} from './chartModel';
import type {
  ChartImageExport,
  ChartImageOptions,
  ChartKind,
  ChartProps,
  ChartSeries,
  ColumnHit,
  ColumnView,
  PlotProps,
} from './chartModel';

export interface ChartFrameProps extends ChartProps {
  /** Draws the plot with one library. */
  plot: ComponentType<PlotProps>;
  /** Draws the chart into an image with the same library. */
  exportImage?: ChartImageExport;
}

interface OpenColumn {
  hit: ColumnHit;
  /** The drawing the column was clicked on; another drawing closes the details. */
  drawing: object;
}

const CARD_GAP = 12;
/** An image is never narrower than this, in CSS pixels. */
const MIN_IMAGE_WIDTH = 320;
/** Between the bars and the outline around them. */
const OUTLINE_GAP = 3;

function SeriesMarker({
  kind,
  series,
  index,
}: {
  kind: ChartKind;
  series: readonly ChartSeries[];
  index: number;
}) {
  const color = series[index]?.color;
  return seriesLayout(kind, index).type === 'line' ? (
    <span
      aria-hidden="true"
      className="inline-block h-0.5 w-3 shrink-0"
      style={{ backgroundColor: color }}
    />
  ) : (
    <span
      aria-hidden="true"
      className="inline-block h-2.5 w-2.5 shrink-0 rounded-sm"
      style={{ backgroundColor: color }}
    />
  );
}

/**
 * What every chart has around its plot, whatever library draws it: the series checkboxes, the
 * unit, and the values of a clicked column in a card above it, closed with its button or Escape.
 * It also keeps the columns in view while the plot scrolls: a window from the first column on,
 * until the plot shows all of them.
 */
export function ChartFrame({
  plot: Plot,
  kind,
  categories,
  series,
  label,
  height,
  formatValue,
  unit,
  columnTitles,
  formatAmount = formatValue,
  filter,
  exportFileName,
  exportImage,
  className,
}: ChartFrameProps) {
  const { t } = useTranslation();
  const DownloadIcon = useCustomIcon(<Download />, { size: 'md', tone: 'neutral' });
  const [imageDialogOpen, setImageDialogOpen] = useState(false);
  const [imageOptions, setImageOptions] = useState(DEFAULT_CHART_IMAGE_OPTIONS);
  const titleId = useId();
  const area = useRef<HTMLDivElement>(null);
  const [hidden, setHidden] = useState<ReadonlySet<string>>(() => new Set());
  const [open, setOpen] = useState<OpenColumn | null>(null);
  // New columns are shown from the first one, a window at a time.
  const [shown, setShown] = useState({ categories, first: 0, showAll: false });
  const view = useMemo<ColumnView>(
    () =>
      shown.categories === categories
        ? { first: firstInView(categories.length, shown.first), showAll: shown.showAll }
        : { first: 0, showAll: false },
    [shown, categories],
  );

  const drawn = useMemo(
    () => series.map((item) => ({ ...item, hidden: hidden.has(item.id) })),
    [series, hidden],
  );
  // Scrolling moves the columns, so the details close as they do for a new drawing.
  const drawing = useMemo(
    () => ({ kind, categories, drawn, height, view }),
    [kind, categories, drawn, height, view],
  );
  const latestDrawing = useRef(drawing);
  useLayoutEffect(() => {
    latestDrawing.current = drawing;
  });
  const hasDetails = columnTitles !== undefined;
  const onColumn = useCallback(
    (hit: ColumnHit) => {
      if (hasDetails) setOpen({ hit, drawing: latestDrawing.current });
    },
    [hasDetails],
  );
  const close = useCallback(() => setOpen(null), []);
  const onView = useCallback((next: ColumnView) => {
    const columns = latestDrawing.current.categories;
    setShown((current) =>
      current.categories === columns &&
      current.first === next.first &&
      current.showAll === next.showAll
        ? current
        : { categories: columns, ...next },
    );
  }, []);
  const hit = open?.drawing === drawing ? open.hit : null;

  // A new width moves the columns, so the details close.
  useEffect(() => {
    const element = area.current;
    if (!element || typeof ResizeObserver === 'undefined') return;
    let width = element.clientWidth;
    const observer = new ResizeObserver(() => {
      if (element.clientWidth !== width) {
        width = element.clientWidth;
        close();
      }
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, [close]);

  const toggle = (id: string) =>
    setHidden((current) => {
      const next = new Set(current);
      if (!next.delete(id)) next.add(id);
      return next;
    });

  // Only what the column holds: a hidden series or a zero amount is left out.
  const rows = hit
    ? drawn.flatMap((item, index) => {
        const value = item.values[hit.index] ?? 0;
        return item.hidden || value === 0 ? [] : [{ item, index, value }];
      })
    : [];

  // The image holds the series ticked on the page and the columns the dialog asks for.
  const saveImage = async (options: ChartImageOptions) => {
    if (!exportImage || !exportFileName) return;
    const url = await exportImage({
      kind,
      ...columnsInImage(categories, drawn, view, options.columns),
      formatValue,
      unit,
      width: Math.max(area.current?.clientWidth ?? 0, MIN_IMAGE_WIDTH),
      height,
      options,
    });
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = exportFileName + '.' + options.format;
    anchor.click();
    setImageOptions(options);
    setImageDialogOpen(false);
  };

  return (
    <div className={cx('w-full min-w-0', className)}>
      <div className="mb-2 flex flex-wrap items-start justify-between gap-x-6 gap-y-2">
        <fieldset className="m-0 min-w-0 border-0 p-0">
          <legend className="mb-1 p-0 text-sm font-bold text-[var(--text)]">
            {t('common.chart.showOnChart')}
          </legend>
          <div className="flex flex-wrap gap-x-4 gap-y-1">
            {series.map((item, index) => (
              <label
                key={item.id}
                className="inline-flex min-h-8 cursor-pointer items-center gap-2 text-sm text-[var(--text)]"
              >
                <input
                  type="checkbox"
                  checked={!hidden.has(item.id)}
                  onChange={() => toggle(item.id)}
                  className="h-4 w-4 cursor-pointer accent-[var(--accent)]"
                />
                <SeriesMarker kind={kind} series={series} index={index} />
                {item.name}
              </label>
            ))}
          </div>
        </fieldset>
        {exportImage && exportFileName ? (
          <button
            type="button"
            onClick={() => setImageDialogOpen(true)}
            className="group inline-flex min-h-8 cursor-pointer items-center gap-1 rounded-sm text-sm text-[var(--muted)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus)]"
          >
            <DownloadIcon />
            <span className="underline group-hover:no-underline">
              {t('common.chart.image.open')}
            </span>
          </button>
        ) : null}
      </div>
      {imageDialogOpen ? (
        <ChartImageDialog
          initialOptions={imageOptions}
          scrolling={scrolls(categories.length) && !view.showAll}
          onSave={saveImage}
          onCancel={() => setImageDialogOpen(false)}
        />
      ) : null}
      {unit ? <div className="mb-1 text-xs font-bold text-[var(--muted)]">{unit}</div> : null}
      <div ref={area} className="relative">
        <Plot
          kind={kind}
          categories={categories}
          series={drawn}
          label={label}
          height={height}
          formatValue={formatValue}
          filter={filter}
          onColumn={onColumn}
          view={view}
          onView={onView}
        />
        {hit && rows.length > 0 ? (
          <>
            <div
              aria-hidden="true"
              className="pointer-events-none absolute rounded border-2 border-[var(--text)]"
              style={{
                left: hit.left - OUTLINE_GAP,
                width: hit.right - hit.left + 2 * OUTLINE_GAP,
                top: hit.top - 2,
                height: Math.max(hit.bottom - hit.top + 4, 4),
              }}
            />
            <ColumnCard x={hit.x} top={hit.top}>
              <div
                role="dialog"
                aria-labelledby={titleId}
                onKeyDown={(event: KeyboardEvent) => {
                  if (event.key === 'Escape') close();
                }}
                className="w-max max-w-[min(80vw,22rem)] p-3 text-sm"
              >
                <div className="mb-2 flex items-center justify-between gap-6">
                  <span id={titleId} className="text-[var(--muted)]">
                    {columnTitles?.[hit.index] ?? categories[hit.index]}
                  </span>
                  <button
                    type="button"
                    aria-label={t('common.chart.closeDetails')}
                    onClick={close}
                    className="-m-1 rounded p-1 text-[var(--muted)] hover:text-[var(--text)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--focus)]"
                  >
                    <span aria-hidden="true" className="pi pi-times block text-sm" />
                  </button>
                </div>
                <dl className="m-0 grid grid-cols-[1fr_auto] gap-x-6 gap-y-1">
                  {rows.map(({ item, index, value }) => (
                    <div key={item.id} className="contents">
                      <dt className="flex items-center gap-2 whitespace-nowrap text-[var(--text)]">
                        <SeriesMarker kind={kind} series={series} index={index} />
                        {item.name}
                      </dt>
                      <dd className="m-0 whitespace-nowrap text-right tabular-nums text-[var(--text)]">
                        <span className="font-bold">{formatAmount(value)}</span>
                        {unit ? '\u00a0' + unit : null}
                      </dd>
                    </div>
                  ))}
                </dl>
              </div>
            </ColumnCard>
          </>
        ) : null}
      </div>
    </div>
  );
}

/**
 * A card above a point with a notch pointing down at it. The card stays inside the plot's width
 * and may reach over what is above the plot; the notch stays on the column.
 */
function ColumnCard({ x, top, children }: { x: number; top: number; children: ReactNode }) {
  const card = useRef<HTMLDivElement>(null);
  const [place, setPlace] = useState<{ left: number; top: number } | null>(null);
  useLayoutEffect(() => {
    const element = card.current;
    const container = element?.parentElement;
    if (!element || !container) return;
    const maxLeft = Math.max(0, container.clientWidth - element.offsetWidth);
    const next = {
      left: Math.min(Math.max(x - element.offsetWidth / 2, 0), maxLeft),
      top: top - CARD_GAP - element.offsetHeight,
    };
    setPlace((current) =>
      current && current.left === next.left && current.top === next.top ? current : next,
    );
  }, [x, top, children]);

  return (
    <>
      <div
        ref={card}
        className="absolute z-20 rounded border border-[var(--border)] bg-[var(--surface)] shadow-lg"
        style={place ? place : { left: 0, top: 0, visibility: 'hidden' }}
      >
        {children}
      </div>
      {place ? (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute z-30 h-3 w-3 rotate-45 border-b border-r border-[var(--border)] bg-[var(--surface)]"
          style={{ left: x - 6, top: top - CARD_GAP - 6 }}
        />
      ) : null}
    </>
  );
}
