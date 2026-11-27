import {
  renderCellValue,
  TableCellSkeleton,
  type GenericDataTableCellProps,
  type GenericDataTableFieldWithValue,
} from '@/ui';
import type { StaticDictionary } from './dictionaries.api';
import { useDictionary } from './useDictionary';

/**
 * A table cell for a field of any row that holds a dictionary code: it shows the label of the
 * code. A value the dictionary does not know is shown as the service sent it, and so is every
 * value when the dictionary could not be loaded.
 */
export function DictionaryCell<
  T extends object,
  K extends GenericDataTableFieldWithValue<T, string>,
>({
  dictionary,
  value,
  notAvailable,
  rowIndex,
}: GenericDataTableCellProps<T, K> & {
  dictionary: StaticDictionary;
}) {
  const { labelOf, loading } = useDictionary(dictionary);

  if (loading) return <TableCellSkeleton rowIndex={rowIndex} />;
  const label = typeof value === 'string' ? labelOf(value) : undefined;
  return renderCellValue(label ?? value, notAvailable);
}
