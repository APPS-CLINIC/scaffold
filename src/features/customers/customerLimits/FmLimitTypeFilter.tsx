import { useTranslation } from 'react-i18next';
import type { MessageKey } from '@/i18n/messages/pl';
import { Chips } from '@/ui';
import type { FmLimitTypeSelection } from './fmLimits.filters';
import { FM_LIMIT_TYPE_LABELS } from './fmLimits.labels';
import { FM_LIMIT_TYPES, type FmLimitType } from './fmLimits.types';

const ALL = 'ALL';

type ChipValue = typeof ALL | FmLimitType;

const CHIP_VALUES: readonly ChipValue[] = [ALL, ...FM_LIMIT_TYPES];

const LABEL_KEYS: Record<ChipValue, MessageKey> = {
  ALL: 'customers.details.limits.fm.filter.all',
  ...FM_LIMIT_TYPE_LABELS,
};

/**
 * The types chosen after a change of the chip group. "All" is exclusive: picking it clears the
 * types, picking a type drops it, and unselecting the last type brings it back.
 */
function nextSelection(next: unknown, current: FmLimitTypeSelection): FmLimitTypeSelection | null {
  if (!Array.isArray(next)) return null;
  if (current.length > 0 && next.includes(ALL)) return [];
  return FM_LIMIT_TYPES.filter((type) => next.includes(type));
}

const sameSelection = (a: FmLimitTypeSelection, b: FmLimitTypeSelection) =>
  a.length === b.length && a.every((type) => b.includes(type));

export interface FmLimitTypeFilterProps {
  value: FmLimitTypeSelection;
  onChange: (value: FmLimitTypeSelection) => void;
  className?: string;
}

/**
 * Chips over the limit types — all, settlement, pre-settlement, money market — where several
 * types can be chosen together. Controlled: the owning view keeps the chosen types and narrows
 * its groups with `filterFmLimitGroups`; no type chosen means all. The group also names the
 * chosen types in visually hidden text for assistive technology.
 */
export function FmLimitTypeFilter({ value, onChange, className }: FmLimitTypeFilterProps) {
  const { t } = useTranslation();
  const chosen: readonly ChipValue[] = value.length === 0 ? [ALL] : value;

  return (
    <div
      role="group"
      aria-label={t('customers.details.limits.fm.filter.ariaLabel')}
      className={className}
    >
      <Chips
        multiple
        value={[...chosen]}
        onChange={(next: unknown) => {
          const selection = nextSelection(next, value);
          if (selection && !sameSelection(selection, value)) onChange(selection);
        }}
        wrap
      >
        {CHIP_VALUES.map((chip) => (
          <Chips.Chip key={chip} label={t(LABEL_KEYS[chip])} value={chip} />
        ))}
      </Chips>
      <span className="sr-only" aria-live="polite">
        {t('customers.details.limits.fm.filter.selected', {
          labels: chosen.map((chip) => t(LABEL_KEYS[chip])).join(', '),
        })}
      </span>
    </div>
  );
}
