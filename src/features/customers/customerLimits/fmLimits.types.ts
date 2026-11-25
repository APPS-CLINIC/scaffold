/** The limit types the screen can be narrowed to, in the order of their chips. */
export const FM_LIMIT_TYPES = ['SETTLEMENT', 'PRE_SETTLEMENT', 'MONEY_MARKET'] as const;

export type FmLimitType = (typeof FM_LIMIT_TYPES)[number];

/** Whether a group holds the limits of the local entity or of the whole group. */
export const FM_LIMIT_SCOPES = ['LOCAL', 'GLOBAL'] as const;

export type FmLimitScope = (typeof FM_LIMIT_SCOPES)[number];

/** One row of a limit table, as the service sends it. */
export interface FmLimitResponse {
  /** The label shown in the first column, such as "Today" or ">SPOT". */
  name: string;
  currency: string;
  granted: number | null;
  utilized: number | null;
}

/**
 * One section of the screen: every limit of one type and one scope, with the totals shown
 * above its table. `limitType` and `scope` are plain strings here, so a value this version
 * does not know still reaches the screen.
 */
export interface FmLimitGroupResponse {
  limitType: string;
  scope: string;
  grantedTotal: number | null;
  utilizedTotal: number | null;
  /** The currency both totals are expressed in. */
  totalCurrency: string;
  /** In display order. */
  limits: FmLimitResponse[];
}

export interface FmLimitsResponse {
  /** The day the limits are valid for, as `YYYY-MM-DD`. */
  asOf: string | null;
  /** In display order. */
  groups: FmLimitGroupResponse[];
}

/** A table row with the key the table tells its rows apart by. */
export interface FmLimit extends FmLimitResponse {
  key: string;
}

export interface FmLimitGroup extends Omit<FmLimitGroupResponse, 'limits'> {
  /** Identifies the section in the list and in the set of expanded sections. */
  key: string;
  limits: FmLimit[];
}

export interface FmLimits {
  asOf: string | null;
  groups: FmLimitGroup[];
}
