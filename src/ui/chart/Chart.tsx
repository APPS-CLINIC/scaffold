import { Suspense, lazy } from 'react';
import { LoadingSpinner } from 'iwa-react-components';
import type { ChartProps } from './chartModel';

// The chart library loads with the first chart drawn, not with every screen that imports `@/ui`.
const EChartsChart = lazy(async () => {
  const { EChartsChart } = await import('./EChartsChart');
  return { default: EChartsChart };
});

/** A chart; a spinner holds its place until the chart library has loaded. */
export function Chart(props: ChartProps) {
  return (
    <Suspense fallback={<LoadingSpinner size="16" />}>
      <EChartsChart {...props} />
    </Suspense>
  );
}
