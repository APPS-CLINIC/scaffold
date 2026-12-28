import { Calendar } from 'primereact/calendar';
import { twMerge } from 'iwa-react-components';
import { Calendar as CalendarIcon } from 'ing-react-icons';

export interface PeriodPickerProps {
  /** A month ("01.2024") or a year ("2024"). */
  view: 'month' | 'year';
  /** The first day of the chosen month or year. */
  value: Date | null;
  onChange: (value: Date | null) => void;
  minDate?: Date;
  maxDate?: Date;
  id?: string;
  className?: string;
  inputClassName?: string;
}

/**
 * Picks a whole month or a whole year from a calendar that shows only those. It looks like the
 * day picker: a framed field with the calendar icon inside on the right.
 */
export function PeriodPicker({
  view,
  value,
  onChange,
  minDate,
  maxDate,
  id,
  className,
  inputClassName,
}: PeriodPickerProps) {
  return (
    <span className={twMerge('relative inline-flex', className)}>
      <Calendar
        inputId={id}
        view={view}
        dateFormat={view === 'month' ? 'mm.yy' : 'yy'}
        value={value}
        onChange={(event) => onChange(event.value instanceof Date ? event.value : null)}
        minDate={minDate}
        maxDate={maxDate}
        appendTo={document.body}
        className="w-full"
        inputClassName={twMerge(
          'h-10 w-full rounded border border-[var(--muted)] bg-[var(--surface)] pl-3 pr-10 text-sm text-[var(--text)]',
          inputClassName,
        )}
      />
      {/* The field opens the calendar itself; the icon only shows what it is. */}
      <CalendarIcon
        aria-hidden="true"
        className="pointer-events-none absolute right-3 top-1/2 h-5 w-5 -translate-y-1/2 text-[var(--navigation-accent)]"
      />
    </span>
  );
}
