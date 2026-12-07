import { subDays } from 'date-fns/subDays';

export const TRIAL_SERIES = [
  { id: 'used', labelKey: 'charts.trial.series.used', color: '#3b3bc4' },
  { id: 'available', labelKey: 'charts.trial.series.available', color: '#aab4c3' },
  { id: 'exceeded', labelKey: 'charts.trial.series.exceeded', color: '#d0021b' },
  { id: 'granted', labelKey: 'charts.trial.series.granted', color: '#3d8fd6' },
] as const;

export type TrialSeriesId = (typeof TRIAL_SERIES)[number]['id'];

export interface TrialData {
  days: Date[];
  values: Record<TrialSeriesId, number[]>;
}

/** The same numbers on every call, so both libraries and the tests see equal data. */
function seededRandom(seed: number): () => number {
  let state = seed;
  return () => {
    state = (state * 1_103_515_245 + 12_345) % 2_147_483_648;
    return state / 2_147_483_648;
  };
}

/** A facility's daily granted limit and its use, ending on `lastDay`. */
export function buildTrialData(lastDay: Date, count: number): TrialData {
  const random = seededRandom(count);
  const values: TrialData['values'] = { used: [], available: [], exceeded: [], granted: [] };
  const days = Array.from({ length: count }, (_, index) => subDays(lastDay, count - 1 - index));
  days.forEach((_, index) => {
    const granted = index < (count * 2) / 3 ? 1_000_000 : 1_200_000;
    const demand = granted * (0.6 + 0.3 * Math.sin(index / 4) + 0.25 * random());
    const used = Math.round(Math.min(demand, granted));
    values.granted.push(granted);
    values.used.push(used);
    values.available.push(granted - used);
    values.exceeded.push(Math.round(Math.max(demand - granted, 0)));
  });
  return { days, values };
}
