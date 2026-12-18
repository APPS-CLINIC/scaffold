import { InlineLink } from '@/ui';
import { Link } from 'react-router-dom';
import type { GenericDataTableCellProps, GenericDataTableField } from '../GenericDataTable.types';
import { renderCellValue } from './cellValue';

export interface UnderlinedTextCellProps<
  T extends object,
  K extends GenericDataTableField<T> = GenericDataTableField<T>,
> extends GenericDataTableCellProps<T, K> {
  /** Renders the value as a real link; derive the URL from the row. */
  href?: string | ((row: T) => string);
  /** Internal route destination; preserves SPA navigation and the caller's query. */
  to?: string | ((row: T) => string);
  openInNewTab?: boolean;
}

export function UnderlinedTextCell<
  T extends object,
  K extends GenericDataTableField<T> = GenericDataTableField<T>,
>({ value, row, notAvailable, href, to, openInNewTab }: UnderlinedTextCellProps<T, K>) {
  if (
    value === null ||
    value === undefined ||
    value === '' ||
    (typeof value !== 'string' &&
      typeof value !== 'number' &&
      typeof value !== 'boolean' &&
      typeof value !== 'bigint')
  ) {
    return notAvailable;
  }

  if (to !== undefined) {
    return (
      <Link
        to={typeof to === 'function' ? to(row) : to}
        target={openInNewTab ? '_blank' : undefined}
        rel={openInNewTab ? 'noopener noreferrer' : undefined}
        className="break-words font-medium text-[var(--accent)] underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus)]"
      >
        {renderCellValue(value, notAvailable)}
      </Link>
    );
  }

  if (href !== undefined) {
    // A plain link, not InlineLink: the library puts the label in an inline-block box, so
    // a name that wraps got its underline under one line only. As plain text in the link,
    // every line is underlined. Same look as before: colour pinned, no hover effect.
    return (
      <a
        href={typeof href === 'function' ? href(row) : href}
        target={openInNewTab ? '_blank' : undefined}
        rel={openInNewTab ? 'noopener noreferrer' : undefined}
        className="break-words text-xs font-medium text-[#506579] underline decoration-1 underline-offset-2 outline-none"
      >
        {renderCellValue(value, notAvailable)}
      </a>
    );
  }

  return (
    <InlineLink
      size="small"
      // InlineLink truncates overflowing labels to one line with an ellipsis
      // and its overflow-tooltip layer forces a default cursor. Table cells
      // must wrap fully, so force the overrides onto it and every node inside.
      // The text renders plain: no underline, no outline and no hover effect,
      // color pinned, inner layers ignore the pointer.
      className="!cursor-pointer !whitespace-normal !text-[#506579] !no-underline !outline-none break-words font-medium ![text-overflow:clip] hover:!text-[#506579] hover:!no-underline focus:!outline-none focus-visible:!outline-none [&_*]:pointer-events-none [&_*]:!cursor-pointer [&_*]:!whitespace-normal [&_*]:!break-words [&_*]:!no-underline [&_*]:!overflow-visible [&_*]:![text-overflow:clip]"
      innerWrapperClassName="whitespace-normal break-words"
      label={String(value)}
    />
  );
}
