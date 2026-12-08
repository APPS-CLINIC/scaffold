import { useLayoutEffect, useMemo, useRef } from 'react';
import { Chart } from 'primereact/chart';
import { ChartFrame } from './ChartFrame';
import { columnTop, readChartPalette } from './chartModel';
import type { ChartProps, PlotProps } from './chartModel';
import { buildChartJsConfig, chartClicksPlugin } from './chartJsConfig';
import type { ChartClicks } from './chartJsConfig';

const FILL = { height: '100%', position: 'relative' } as const;

/** Chart.js has no scroll bar, so this plot draws every column, however many there are. */
function PrimePlot({
  kind,
  categories,
  series,
  label,
  height,
  formatValue,
  filter,
  onColumn,
}: PlotProps) {
  const palette = useMemo(() => readChartPalette(), []);
  const clicks = (): ChartClicks => ({
    onOpen: filter?.onOpen,
    color: palette.muted,
    topOf: (index) => columnTop(kind, series, index),
    onColumn,
  });
  const latest = useRef(clicks());
  useLayoutEffect(() => {
    latest.current = clicks();
  });
  // The component redraws only when its data, options or type change, so the plugin stays put.
  const plugins = useMemo(() => [chartClicksPlugin(() => latest.current)], []);
  const hasFilter = filter != null;
  const config = useMemo(
    () => buildChartJsConfig({ kind, categories, series, formatValue, hasFilter }, palette),
    [kind, categories, series, formatValue, hasFilter, palette],
  );

  // The component ignores new styles until its data change, so the height sits on a wrapper
  // and Chart.js follows the wrapper's size.
  return (
    <div style={{ height }} className="w-full">
      <Chart
        type={config.type}
        data={config.data}
        options={config.options}
        plugins={plugins}
        // The `ariaLabel` prop would also land on the root as an unknown attribute.
        pt={{ canvas: { 'aria-label': label } }}
        style={FILL}
      />
    </div>
  );
}

/** A chart drawn with the PrimeReact `Chart` component, which loads Chart.js on first use. */
export function PrimeChart(props: ChartProps) {
  return <ChartFrame {...props} plot={PrimePlot} />;
}
