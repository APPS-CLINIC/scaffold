import { describe, expect, it } from 'vitest';
import {
  USAGE_SERIES,
  formatAxisAmount,
  formatPeriodLabel,
  formatUsageAmount,
  usageAmounts,
  usageChartSeries,
  usageSegments,
} from './facilityUsage';
import type { FacilityUsageDay } from './facilityUsage';
import { mockFacilityUsage } from './facilityUsage.mock';

const day = (grantedMinor: number, utilizedMinor: number): FacilityUsageDay => ({
  date: '2024-03-04',
  grantedMinor,
  utilizedMinor,
});

describe('usageAmounts and usageSegments', () => {
  it('splits usage within the limit into used and available', () => {
    expect(usageAmounts(day(100, 60))).toEqual({
      granted: 100,
      utilized: 60,
      available: 40,
      exceeded: 0,
    });
    expect(usageSegments(day(100, 60))).toEqual(usageAmounts(day(100, 60)));
  });

  it('stacks the part over the limit from the limit up, while the callout keeps all usage', () => {
    expect(usageAmounts(day(100, 120))).toEqual({
      granted: 100,
      utilized: 120,
      available: 0,
      exceeded: 20,
    });
    expect(usageSegments(day(100, 120))).toMatchObject({
      utilized: 100,
      available: 0,
      exceeded: 20,
    });
  });

  it('has nothing left and nothing over at exactly the limit', () => {
    expect(usageSegments(day(100, 100))).toMatchObject({
      utilized: 100,
      available: 0,
      exceeded: 0,
    });
  });

  it('draws all usage as over the limit when there is no limit', () => {
    expect(usageSegments(day(0, 50))).toMatchObject({ utilized: 0, available: 0, exceeded: 50 });
    expect(usageSegments(day(100, 0))).toMatchObject({ utilized: 0, available: 100 });
  });
});

describe('usageChartSeries', () => {
  it('gives a line for the limit and one stack for usage, in major units', () => {
    const series = usageChartSeries(
      [day(10_000, 12_000), day(10_000, 4_000)],
      new Set(['granted', 'exceeded'] as const),
      (key) => key.toUpperCase(),
    );
    expect(series.map(({ id, kind, stack, visible }) => ({ id, kind, stack, visible }))).toEqual([
      { id: 'granted', kind: 'line', stack: undefined, visible: true },
      { id: 'utilized', kind: 'bar', stack: 'usage', visible: false },
      { id: 'available', kind: 'bar', stack: 'usage', visible: false },
      { id: 'exceeded', kind: 'bar', stack: 'usage', visible: true },
    ]);
    expect(series.map((entry) => entry.values)).toEqual([
      [100, 100],
      [100, 40],
      [0, 60],
      [20, 0],
    ]);
    expect(series[0]?.name).toBe('GRANTED');
  });
});

describe('formatPeriodLabel', () => {
  it('writes a day as DD, the first three letters of the month and the year', () => {
    expect(formatPeriodLabel('2024-01-01', 'day', 'pl')).toBe('01 Sty 2024');
    expect(formatPeriodLabel('2024-10-15', 'day', 'pl')).toBe('15 Paź 2024');
    expect(formatPeriodLabel('2024-09-30', 'day', 'en')).toBe('30 Sep 2024');
    expect(formatPeriodLabel('2024-09-30', 'day', 'en-GB')).toBe('30 Sep 2024');
  });

  it('has month and year forms for the other views', () => {
    expect(formatPeriodLabel('2024-05-01', 'month', 'pl')).toBe('Maj 2024');
    expect(formatPeriodLabel('2024-05-01', 'year', 'en')).toBe('2024');
  });

  it('shows a value that is not a date as it came', () => {
    expect(formatPeriodLabel('2024-02-31', 'day', 'pl')).toBe('2024-02-31');
  });
});

describe('amount formats', () => {
  it('groups every thousand and names the currency by its code', () => {
    expect(formatUsageAmount(100_000, 'PLN', 'pl')).toBe('1 000,00 PLN');
    expect(formatUsageAmount(123_456_789, 'EUR', 'en')).toBe('1,234,567.89 EUR');
    expect(formatAxisAmount(1500, 'pl')).toBe('1 500');
  });
});

describe('mockFacilityUsage', () => {
  it('covers every day of the period inclusive', () => {
    const year = mockFacilityUsage('2024-01-01', '2024-12-31');
    expect(year).toHaveLength(366);
    expect(year[0]?.date).toBe('2024-01-01');
    expect(year.at(-1)?.date).toBe('2024-12-31');
    expect(mockFacilityUsage('2024-12-01', '2024-12-31')).toHaveLength(31);
  });

  it('includes the cases the chart has to show', () => {
    const days = mockFacilityUsage('2024-01-01', '2024-12-31');
    const amounts = days.map(usageAmounts);
    expect(amounts.some((entry) => entry.exceeded > 0)).toBe(true);
    expect(amounts.some((entry) => entry.utilized === 0)).toBe(true);
    expect(amounts.some((entry) => entry.utilized === entry.granted)).toBe(true);
    expect(new Set(days.map((entry) => entry.grantedMinor)).size).toBeGreaterThan(1);
    expect(mockFacilityUsage('2024-01-01', '2024-12-31')).toEqual(days);
  });

  it('lists the series in legend order', () => {
    expect(USAGE_SERIES).toEqual(['granted', 'utilized', 'available', 'exceeded']);
  });
});
