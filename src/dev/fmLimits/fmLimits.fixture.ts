import type {
  FmLimitGroupResponse,
  FmLimitResponse,
  FmLimitsResponse,
} from '@/features/customers/customerLimits/fmLimits.types';

const SETTLEMENT_NAMES = ['Today', 'Tomorrow', 'SPOT', '>SPOT'] as const;
const TENOR_NAMES = ['1M', '3M', '6M', '1Y', '2Y', '3Y', '5Y', '7Y', '10Y', '>10Y'] as const;
/** Longer than a table page usually is, to show that a group is never cut. */
const MONEY_MARKET_NAMES = ['ON', 'TN', ...TENOR_NAMES] as const;

/** Synthetic rows: each granted limit grows by one step and a fixed share of it is utilized. */
function limits(
  names: readonly string[],
  currency: string,
  step: number,
  utilizedShare: number,
): FmLimitResponse[] {
  return names.map((name, index) => {
    const granted = step * (index + 1);

    return { name, currency, granted, utilized: Math.round(granted * utilizedShare * 100) / 100 };
  });
}

function group(
  limitType: string,
  scope: string,
  rows: FmLimitResponse[],
  totals: Pick<FmLimitGroupResponse, 'grantedTotal' | 'utilizedTotal'>,
): FmLimitGroupResponse {
  return { limitType, scope, ...totals, totalCurrency: 'PLN', limits: rows };
}

/**
 * Example answer of the FM limits request: six groups in display order. The settlement rows
 * are in EUR while their totals are in PLN: a total comes with the answer and is never summed
 * from the rows below it.
 */
export const fmLimitsResponseFixture: FmLimitsResponse = {
  asOf: '2026-06-12',
  groups: [
    group('SETTLEMENT', 'LOCAL', limits(SETTLEMENT_NAMES, 'EUR', 250_000, 0.57), {
      grantedTotal: 10_650_000,
      utilizedTotal: 6_070_500,
    }),
    group('SETTLEMENT', 'GLOBAL', limits(SETTLEMENT_NAMES, 'EUR', 400_000, 0.41), {
      grantedTotal: 17_040_000,
      utilizedTotal: 6_986_400,
    }),
    group('PRE_SETTLEMENT', 'LOCAL', limits(TENOR_NAMES, 'PLN', 150_000, 0.62), {
      grantedTotal: 8_250_000,
      utilizedTotal: 5_115_000,
    }),
    group('PRE_SETTLEMENT', 'GLOBAL', limits(TENOR_NAMES, 'PLN', 300_000, 0.35), {
      grantedTotal: 16_500_000,
      utilizedTotal: 5_775_000,
    }),
    group('MONEY_MARKET', 'LOCAL', limits(MONEY_MARKET_NAMES, 'PLN', 200_000, 0.48), {
      grantedTotal: 11_000_000,
      utilizedTotal: 5_280_000,
    }),
    group('MONEY_MARKET', 'GLOBAL', limits(MONEY_MARKET_NAMES, 'PLN', 500_000, 0.22), {
      grantedTotal: 27_500_000,
      utilizedTotal: 6_050_000,
    }),
  ],
};
