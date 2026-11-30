import { useMemo, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Skeleton, TableActions } from '@/ui';
import { FmLimitSection } from './FmLimitSection';
import { FmLimitTypeFilter } from './FmLimitTypeFilter';
import {
  ALL_FM_LIMIT_TYPES,
  filterFmLimitGroups,
  type FmLimitTypeSelection,
} from './fmLimits.filters';
import { fmLimitGroupName } from './fmLimits.labels';
import type { FmLimitGroup } from './fmLimits.types';

export interface FmLimitsViewProps {
  /** The line saying which day the limits are for; it shares its row with the actions. */
  dataAsOf?: ReactNode;
  /** Every group of the customer, in display order. */
  groups: readonly FmLimitGroup[];
  loading?: boolean;
  failed?: boolean;
  /** Downloads every limit type, whatever the chips narrow the screen to. */
  onExport: () => void;
}

/**
 * The FM limits of a customer as collapsible sections. The chips narrow the sections to the
 * chosen limit types; that choice and the expanded sections stay in the view and are not part
 * of the URL. Sections start collapsed, and the switch expands the ones on screen.
 */
export function FmLimitsView({
  dataAsOf,
  groups,
  loading = false,
  failed = false,
  onExport,
}: FmLimitsViewProps) {
  const { t } = useTranslation();
  const [limitTypes, setLimitTypes] = useState<FmLimitTypeSelection>(ALL_FM_LIMIT_TYPES);
  const [expandedKeys, setExpandedKeys] = useState<readonly string[]>([]);
  // While the limits load there is nothing on screen to expand or to call empty.
  const shownGroups = useMemo(
    () => (loading ? [] : filterFmLimitGroups(groups, limitTypes)),
    [groups, limitTypes, loading],
  );
  const shownKeys = useMemo(() => shownGroups.map((group) => group.key), [shownGroups]);
  const empty = !loading && !failed && shownGroups.length === 0;

  const toggle = (key: string) =>
    setExpandedKeys((keys) =>
      keys.includes(key) ? keys.filter((item) => item !== key) : [...keys, key],
    );

  // The switch acts on the sections on screen; a section the chips hide keeps its state.
  const setShownExpanded = (keys: readonly string[]) =>
    setExpandedKeys((current) => [...current.filter((key) => !shownKeys.includes(key)), ...keys]);

  return (
    <div className="min-w-0" aria-busy={loading || undefined}>
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-1">
        {dataAsOf}
        <TableActions
          className="ml-auto"
          expandableKeys={shownKeys}
          expandedKeys={expandedKeys}
          onExpandedKeysChange={setShownExpanded}
          onExport={onExport}
          exportLabel={t('customers.details.limits.fm.export.label')}
        />
      </div>
      <FmLimitTypeFilter value={limitTypes} onChange={setLimitTypes} className="mt-2 min-w-0" />
      {failed ? (
        <p role="alert" className="m-0 mt-4 text-sm text-[var(--text)]">
          {t('customers.details.limits.fm.error')}
        </p>
      ) : null}
      {loading ? (
        <div aria-hidden="true" className="mt-8 space-y-4">
          {[0, 1, 2].map((placeholder) => (
            <div key={placeholder} className="rounded border border-[var(--border)] p-4">
              <Skeleton width={200} height={16} />
              <div className="mt-4 grid gap-6 sm:grid-cols-2">
                {[0, 1].map((total) => (
                  // The skeleton takes no styling props; the wrapping span owns its size.
                  <span key={total} className="block h-14 overflow-hidden rounded">
                    <Skeleton width="100%" height="100%" borderRadius="inherit" />
                  </span>
                ))}
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="mt-8 space-y-4">
          {shownGroups.map((group) => (
            <FmLimitSection
              key={group.key}
              group={group}
              name={fmLimitGroupName(group, t)}
              expanded={expandedKeys.includes(group.key)}
              onToggle={() => toggle(group.key)}
            />
          ))}
        </div>
      )}
      {/* Kept in place so assistive technology announces the message when nothing is left. */}
      <p role="status" className={empty ? 'm-0 mt-4 text-sm text-[var(--muted)]' : 'sr-only'}>
        {empty ? t('customers.details.limits.fm.empty') : null}
      </p>
    </div>
  );
}
