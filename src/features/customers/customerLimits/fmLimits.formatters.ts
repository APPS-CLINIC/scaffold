/**
 * An amount with two decimals and grouped thousands, also for four-digit values, which some
 * locales leave ungrouped by default. The currency is shown apart from the number.
 */
export function formatFmLimitAmount(amount: number, locale: string): string {
  return new Intl.NumberFormat(locale, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
    useGrouping: 'always',
  }).format(amount);
}

/**
 * A total above a table: a whole amount is shown without decimals, any other amount with two.
 * A fraction is never dropped.
 */
export function formatFmLimitTotal(amount: number, locale: string): string {
  return new Intl.NumberFormat(locale, {
    minimumFractionDigits: Number.isInteger(amount) ? 0 : 2,
    maximumFractionDigits: 2,
    useGrouping: 'always',
  }).format(amount);
}
