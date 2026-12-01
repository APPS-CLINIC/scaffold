import { forwardRef, useImperativeHandle } from 'react';
import type { ColumnChartHandle, ColumnChartProps } from '@/ui/chart';
import { columnTop } from '@/ui/chart/columnChart.option';

export const DEFAULT_MAX_VISIBLE_COLUMNS = 60;

/**
 * Stands in for `@/ui/chart` where there is no canvas: each column is a button, the series
 * are a list, and the callout shows when the real chart would show it.
 */
export const ColumnChart = forwardRef<ColumnChartHandle, ColumnChartProps>(function ColumnChart(
  {
    categories,
    series,
    hiddenSeries = 'keep',
    valueAxisName,
    selectedIndex,
    onSelectedIndexChange,
    renderSelection,
    label,
  },
  ref,
) {
  useImperativeHandle(
    ref,
    () => ({ toPng: ({ title }) => `data:image/png;base64,${encodeURIComponent(title)}` }),
    [],
  );
  const callout =
    selectedIndex != null &&
    renderSelection &&
    columnTop(series, hiddenSeries, selectedIndex) != null
      ? renderSelection(selectedIndex)
      : null;
  return (
    <div role="group" aria-label={label} data-value-axis={valueAxisName}>
      <ul aria-label="Chart series">
        {series.map((entry) => (
          <li key={entry.id} data-visible={String(entry.visible)}>
            {entry.name}
          </li>
        ))}
      </ul>
      {categories.map((category, index) => (
        <button
          key={category}
          type="button"
          aria-pressed={selectedIndex === index}
          onClick={() => onSelectedIndexChange(index)}
        >
          {category}
        </button>
      ))}
      {callout}
    </div>
  );
});
