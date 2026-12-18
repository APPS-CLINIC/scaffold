import {
  useCallback,
  useEffect,
  useId,
  useImperativeHandle,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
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
/**
 * From the bars to the outer edge of the outline around them: a 2 px gap, then its 2 px line,
 * which its `border-2` class draws inside its box.
 */
const OUTLINE_OFFSET = 2 + 2;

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
  return seriesLayout(kind, series[index], index).type === 'line' ? (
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

/** A series checkbox: a white box with an orange tick, as in the design. */
function SeriesCheckbox({ checked, onChange }: { checked: boolean; onChange: () => void }) {
  return (
    <span className="relative inline-flex h-5 w-5 shrink-0">
      <input
        type="checkbox"
        checked={checked}
        onChange={onChange}
        className="peer m-0 h-5 w-5 cursor-pointer appearance-none rounded border border-[var(--muted)] bg-[var(--surface)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus)]"
      />
      <svg
        aria-hidden="true"
        viewBox="0 0 20 20"
        className="pointer-events-none absolute inset-0 hidden h-5 w-5 text-[var(--navigation-accent)] peer-checked:block"
      >
        <path
          d="M5.5 10.5l3 3 6-7"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.75"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </span>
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
  showColumnLabel,
  categoryAxisName,
  series,
  label,
  height,
  formatValue,
  unit,
  barRadius,
  barMaxWidth,
  columnTitles,
  formatAmount = formatValue,
  filter,
  exportFileName,
  exportImage,
  imageLink = true,
  ref,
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
  const canSaveImage = exportImage !== undefined && exportFileName !== undefined;
  useImperativeHandle(
    ref,
    () => ({
      openImageDialog: () => {
        if (canSaveImage) setImageDialogOpen(true);
      },
    }),
    [canSaveImage],
  );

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

  // Every ticked series, a zero amount too; a hidden series is left out.
  const rows = hit
    ? drawn.flatMap((item, index) =>
        item.hidden ? [] : [{ item, index, value: item.values[hit.index] ?? 0 }],
      )
    : [];

  // The image holds the series ticked on the page and the columns the dialog asks for.
  const saveImage = async (options: ChartImageOptions) => {
    if (!exportImage || !exportFileName) return;
    const url = await exportImage({
      kind,
      ...columnsInImage({ categories, series: drawn, showColumnLabel }, view, options.columns),
      formatValue,
      unit,
      barRadius,
      barMaxWidth,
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
          <div className="flex flex-wrap gap-x-6 gap-y-1">
            {series.map((item, index) => (
              <label
                key={item.id}
                className="inline-flex min-h-8 cursor-pointer items-center gap-2 text-sm text-[var(--text)]"
              >
                <SeriesCheckbox checked={!hidden.has(item.id)} onChange={() => toggle(item.id)} />
                <span className="ml-2 inline-flex">
                  <SeriesMarker kind={kind} series={series} index={index} />
                </span>
                {item.name}
              </label>
            ))}
          </div>
        </fieldset>
        {canSaveImage && imageLink ? (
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
      {unit ? <div className="mb-2 mt-4 text-sm font-bold text-[var(--text)]">{unit}</div> : null}
      <div ref={area} className="relative">
        <Plot
          kind={kind}
          categories={categories}
          showColumnLabel={showColumnLabel}
          series={drawn}
          label={label}
          height={height}
          formatValue={formatValue}
          barRadius={barRadius}
          barMaxWidth={barMaxWidth}
          filter={filter}
          onColumn={onColumn}
          view={view}
          onView={onView}
        />
        {hit && rows.length > 0 ? (
          <>
            <div
              aria-hidden="true"
              className="pointer-events-none absolute border-2 border-[var(--text)]"
              style={{
                left: hit.left - OUTLINE_OFFSET,
                width: hit.right - hit.left + 2 * OUTLINE_OFFSET,
                top: hit.top - OUTLINE_OFFSET,
                height: hit.bottom - hit.top + 2 * OUTLINE_OFFSET,
                // Its corners follow the round tops of the bars inside it.
                borderRadius: Math.min((hit.right - hit.left) / 2, barRadius ?? 0) + OUTLINE_OFFSET,
              }}
            />
            <ColumnCard x={hit.x} top={hit.top}>
              <div
                role="dialog"
                aria-labelledby={titleId}
                onKeyDown={(event: KeyboardEvent) => {
                  if (event.key === 'Escape') close();
                }}
                className="w-max min-w-[16rem] max-w-[min(80vw,24rem)] p-4 text-sm"
              >
                <div className="mb-4 flex items-center justify-between gap-6">
                  <span id={titleId} className="text-[var(--muted)]">
                    {columnTitles?.[hit.index] ?? categories[hit.index]}
                  </span>
                  <button
                    type="button"
                    aria-label={t('common.chart.closeDetails')}
                    onClick={close}
                    className="-m-1 rounded p-1 text-[var(--text)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--focus)]"
                  >
                    <span aria-hidden="true" className="pi pi-times block text-base" />
                  </button>
                </div>
                <dl className="m-0 grid grid-cols-[1fr_auto] gap-x-8 gap-y-3">
                  {rows.map(({ item, index, value }) => (
                    <div key={item.id} className="contents">
                      <dt className="flex items-center gap-3 whitespace-nowrap text-[var(--text)]">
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
      {categoryAxisName ? (
        <div className="mt-1 text-right text-sm font-bold text-[var(--text)]">
          {categoryAxisName}
        </div>
      ) : null}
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
        className="absolute z-20 rounded border border-[var(--border-subtle)] bg-[var(--surface)] shadow-lg"
        style={place ? place : { left: 0, top: 0, visibility: 'hidden' }}
      >
        {children}
      </div>
      {place ? (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute z-30 h-3 w-3 rotate-45 border-b border-r border-[var(--border-subtle)] bg-[var(--surface)]"
          style={{ left: x - 6, top: top - CARD_GAP - 6 }}
        />
      ) : null}
    </>
  );
}
