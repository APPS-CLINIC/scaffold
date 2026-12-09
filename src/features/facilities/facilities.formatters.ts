import type {
  FacilityAmounts,
  FacilityCurrency,
  FacilityGroupSummary,
  FacilityUsage,
} from './facilities.types';

export function formatFacilityAmount(
  minor: number,
  currency: FacilityCurrency,
  locale: string,
): string {
  return new Intl.NumberFormat(locale, {
    style: 'currency',
    currency,
    currencyDisplay: 'code',
    minimumFractionDigits: 2,
  }).format(minor / 100);
}

/** Use supplied group totals, never the amounts of parents plus their children. */
export function sumFacilitySummaries(
  summaries: readonly FacilityGroupSummary[],
  currency: FacilityCurrency,
): FacilityAmounts {
  return summaries.reduce<FacilityAmounts>(
    (sum, summary) => {
      const amounts = summary.amounts[currency];
      return {
        currency,
        grantedMinor: sum.grantedMinor + amounts.grantedMinor,
        utilizedMinor: sum.utilizedMinor + amounts.utilizedMinor,
        availableMinor: sum.availableMinor + amounts.availableMinor,
        utilization: null,
      };
    },
    { currency, grantedMinor: 0, utilizedMinor: 0, availableMinor: 0, utilization: null },
  );
}

/** A day's utilization: everything drawn, the part above the granted limit included. */
export function dayUtilization(usage: FacilityUsage, index: number): number {
  return (usage.used[index] ?? 0) + (usage.exceeded[index] ?? 0);
}

/** Average and maximum daily utilization over the days shown; none without days. */
export function usageKpis(usage: FacilityUsage): { average: number; max: number } | null {
  if (usage.days.length === 0) return null;
  const values = usage.days.map((_, index) => dayUtilization(usage, index));
  return {
    average: values.reduce((sum, value) => sum + value, 0) / values.length,
    max: Math.max(...values),
  };
}
