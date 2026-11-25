import type { MessageKey } from '@/i18n/messages/pl';
import type { FmLimitGroup, FmLimitScope, FmLimitType } from './fmLimits.types';

export const FM_LIMIT_TYPE_LABELS: Record<FmLimitType, MessageKey> = {
  SETTLEMENT: 'customers.details.limits.fm.type.SETTLEMENT',
  PRE_SETTLEMENT: 'customers.details.limits.fm.type.PRE_SETTLEMENT',
  MONEY_MARKET: 'customers.details.limits.fm.type.MONEY_MARKET',
};

export const FM_LIMIT_SCOPE_LABELS: Record<FmLimitScope, MessageKey> = {
  LOCAL: 'customers.details.limits.fm.scope.LOCAL',
  GLOBAL: 'customers.details.limits.fm.scope.GLOBAL',
};

/**
 * The heading of a group, such as "Settlement · Local". A type or scope without a label is
 * shown as it arrived.
 */
export function fmLimitGroupName(
  group: Pick<FmLimitGroup, 'limitType' | 'scope'>,
  t: (key: MessageKey) => string,
): string {
  const typeKey = (FM_LIMIT_TYPE_LABELS as Partial<Record<string, MessageKey>>)[group.limitType];
  const scopeKey = (FM_LIMIT_SCOPE_LABELS as Partial<Record<string, MessageKey>>)[group.scope];

  return `${typeKey ? t(typeKey) : group.limitType} · ${scopeKey ? t(scopeKey) : group.scope}`;
}
