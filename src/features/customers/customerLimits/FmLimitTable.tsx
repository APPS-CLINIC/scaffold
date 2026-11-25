import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { GenericDataTable } from '@/ui';
import type {
  GenericDataTableCellProps,
  GenericDataTableConfig,
  GenericDataTableLabels,
} from '@/ui';
import { formatFmLimitAmount } from './fmLimits.formatters';
import type { FmLimit } from './fmLimits.types';

function AmountCell({
  value,
  locale,
  notAvailable,
}: GenericDataTableCellProps<FmLimit, 'granted' | 'utilized'>) {
  return value === null ? notAvailable : formatFmLimitAmount(value, locale);
}

const AMOUNT_COLUMN = {
  component: AmountCell,
  // The header label sits in a flex box, so the text alignment alone leaves it on the left.
  headerClassName: 'text-right [&_.p-column-header-content]:justify-end',
  cellClassName: 'text-right tabular-nums',
} as const;

const FM_LIMIT_TABLE_CONFIG: GenericDataTableConfig<FmLimit> = {
  dataKey: 'key',
  fields: [
    {
      field: 'name',
      labelKey: 'customers.details.limits.fm.field.name',
      width: 220,
      alwaysVisible: true,
    },
    { field: 'currency', labelKey: 'customers.details.limits.fm.field.currency', width: 120 },
    {
      field: 'granted',
      labelKey: 'customers.details.limits.fm.field.granted',
      width: 180,
      ...AMOUNT_COLUMN,
    },
    {
      field: 'utilized',
      labelKey: 'customers.details.limits.fm.field.utilized',
      width: 180,
      ...AMOUNT_COLUMN,
    },
  ],
};

const ignoreChange = () => undefined;

export interface FmLimitTableProps {
  /** The name of the group, used to tell the tables of the screen apart. */
  name: string;
  /** Shown in this order; the table neither sorts nor pages them. */
  limits: readonly FmLimit[];
}

/** The limits of one group: name, currency, granted and utilized amount. */
export function FmLimitTable({ name, limits }: FmLimitTableProps) {
  const { t } = useTranslation();
  const labels = useMemo<GenericDataTableLabels<FmLimit>>(() => {
    const table = t('customers.details.limits.fm.table.ariaLabel', { name });

    return {
      table,
      loading: t('common.loading'),
      pagination: table,
      notAvailable: t('customers.value.notAvailable'),
      detailsColumn: t('customers.table.detailsColumn'),
      expandRow: (row) => t('customers.details.limits.fm.table.expandRow', { name: row.name }),
      collapseRow: (row) => t('customers.details.limits.fm.table.collapseRow', { name: row.name }),
    };
  }, [name, t]);

  return (
    <GenericDataTable<FmLimit>
      rows={limits}
      config={FM_LIMIT_TABLE_CONFIG}
      // Every limit of the group is on one page, so the paginator stays hidden. The rule it
      // draws under the rows is kept.
      className="border-b border-[var(--navigation-accent)] [&_.p-paginator]:hidden"
      totalRecords={limits.length}
      page={1}
      pageSize={Math.max(limits.length, 1)}
      noResults={t('customers.details.limits.fm.empty')}
      labels={labels}
      onPageChange={ignoreChange}
      onSortChange={ignoreChange}
    />
  );
}
