import { useLayoutEffect, useMemo, useRef } from 'react';
import { Chart } from 'primereact/chart';
import { cx } from '../cx';
import { readChartPalette } from './chartModel';
import type { ChartProps } from './chartModel';
import { buildChartJsConfig, filterIconPlugin } from './chartJsConfig';

const FILL = { height: '100%', position: 'relative' } as const;

/** A chart drawn with the PrimeReact `Chart` component, which loads Chart.js on first use. */
export function PrimeChart({
  kind,
  categories,
  series,
  label,
  height,
  formatValue,
  filter,
  className,
}: ChartProps) {
  const palette = useMemo(() => readChartPalette(), []);
  const latest = useRef({ onOpen: filter?.onOpen, color: palette.muted });
  useLayoutEffect(() => {
    latest.current = { onOpen: filter?.onOpen, color: palette.muted };
  });
  // The component redraws only when its data, options or type change, so the plugin stays put.
  const plugins = useMemo(() => [filterIconPlugin(() => latest.current)], []);
  const hasFilter = filter != null;
  const config = useMemo(
    () => buildChartJsConfig({ kind, categories, series, formatValue, hasFilter }, palette),
    [kind, categories, series, formatValue, hasFilter, palette],
  );

  // The component ignores new styles until its data change, so the height sits on a wrapper
  // and Chart.js follows the wrapper's size.
  return (
    <div style={{ height }} className={cx('w-full', className)}>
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
