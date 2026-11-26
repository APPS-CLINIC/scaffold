import { STATIC_DICTIONARY, useDictionary } from '@/features/dictionaries';
import { Status, TableCellSkeleton } from '@/ui';
import type { GenericDataTableCellProps } from '@/ui';
import type { Customer } from '../customers.types';

/**
 * The customer status as a status chip. Its label comes from the dictionary; a status the
 * dictionary has no label for is shown by its code, and so is every status when the dictionary
 * could not be loaded.
 */
export function CustomerStatusCell({
  value,
  notAvailable,
  rowIndex,
}: GenericDataTableCellProps<Customer, 'status'>) {
  const { labelOf, loading } = useDictionary(STATIC_DICTIONARY.customerStatus);

  if (value === null) return notAvailable;
  if (loading) return <TableCellSkeleton rowIndex={rowIndex} />;
  return (
    <Status
      type={value === 'ACTIVE' ? 'active' : 'disabled'}
      label={labelOf(value) ?? value}
      className="[&_*]:!text-sm [&_*]:!leading-5"
    />
  );
}
