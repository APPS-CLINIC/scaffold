import { useId } from 'react';
import { useTranslation } from 'react-i18next';
import { ChevronDownIcon } from 'primereact/icons/chevrondown';
import { ActionLink, PrimeIcon, twMerge } from '@/ui';
import { FmLimitTable } from './FmLimitTable';
import { formatFmLimitTotal } from './fmLimits.formatters';
import type { FmLimitGroup } from './fmLimits.types';

const TOTALS = [
  { field: 'grantedTotal', labelKey: 'customers.details.limits.fm.field.granted' },
  { field: 'utilizedTotal', labelKey: 'customers.details.limits.fm.field.utilized' },
] as const;

/** The chart is not available yet: the link is shown and choosing it changes nothing. */
const showChart = () => undefined;

export interface FmLimitSectionProps {
  group: FmLimitGroup;
  /** The heading of the section, such as "Settlement · Local". */
  name: string;
  expanded: boolean;
  onToggle: () => void;
}

/**
 * One group of limits. Its heading, the chart link and both totals are always shown; the table
 * of limits is shown only while the section is expanded.
 */
export function FmLimitSection({ group, name, expanded, onToggle }: FmLimitSectionProps) {
  const { t, i18n } = useTranslation();
  const locale = i18n.resolvedLanguage ?? i18n.language;
  const titleId = useId();
  const tableId = useId();

  return (
    <section
      aria-labelledby={titleId}
      className="min-w-0 rounded border border-[var(--border)] p-4"
    >
      <div className="flex items-start justify-between gap-3">
        <h4 id={titleId} className="m-0 text-sm font-bold text-[var(--text)]">
          {name}
        </h4>
        <button
          type="button"
          className="inline-flex min-h-8 min-w-8 items-center justify-center text-[var(--muted)] transition-colors hover:text-[var(--accent)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus)] motion-reduce:transition-none"
          aria-controls={expanded ? tableId : undefined}
          aria-expanded={expanded}
          aria-label={t(
            expanded
              ? 'customers.details.limits.fm.section.collapse'
              : 'customers.details.limits.fm.section.expand',
            { name },
          )}
          onClick={onToggle}
        >
          <ChevronDownIcon
            aria-hidden="true"
            className={twMerge(
              'h-3 w-3 transition-transform motion-reduce:transition-none',
              expanded && 'rotate-180',
            )}
          />
        </button>
      </div>
      <ActionLink
        icon={<PrimeIcon name="chart-bar" className="text-base text-[var(--navigation-accent)]" />}
        label={t('customers.details.limits.fm.showChart')}
        onClick={showChart}
      />
      <dl className="m-0 mt-3 grid min-w-0 gap-x-6 gap-y-3 sm:grid-cols-2">
        {TOTALS.map(({ field, labelKey }) => {
          const amount = group[field];

          return (
            <div key={field} className="min-w-0 rounded bg-[var(--surface-muted)] px-4 py-3">
              <dt className="text-xs text-[var(--muted)]">{t(labelKey)}</dt>
              <dd className="m-0 mt-1 break-words text-sm font-bold tabular-nums text-[var(--text)]">
                {amount === null
                  ? t('customers.value.notAvailable')
                  : `${formatFmLimitTotal(amount, locale)} ${group.totalCurrency}`}
              </dd>
            </div>
          );
        })}
      </dl>
      {expanded ? (
        <div id={tableId} className="mt-4 min-w-0">
          <FmLimitTable name={name} limits={group.limits} />
        </div>
      ) : null}
    </section>
  );
}
