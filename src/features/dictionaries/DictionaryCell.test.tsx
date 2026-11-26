import { screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { makeStore, type AppStore } from '@/app/store';
import i18n from '@/i18n';
import { installCustomerApiTestTransport } from '@/test/customerApiTestTransport';
import { seedStaticDictionaries } from '@/test/customerFilterDictionaries.fixture';
import { renderWithProviders } from '@/test/renderWithProviders';
import { DictionaryCell } from './DictionaryCell';
import type { StaticDictionary } from './dictionaries.api';

/** The cell takes any row; it only needs a field that holds a code. */
interface Row {
  id: number;
  code: string | null;
}

let fetchMock: ReturnType<typeof installCustomerApiTestTransport>;

function renderCell(
  code: string | null,
  {
    dictionary = 'customer-type',
    store = makeStore(),
  }: { dictionary?: StaticDictionary; store?: AppStore } = {},
) {
  const row: Row = { id: 1, code };
  return renderWithProviders(
    <DictionaryCell
      dictionary={dictionary}
      row={row}
      field="code"
      value={row.code}
      locale="en"
      notAvailable="–"
      rowIndex={0}
    />,
    { store },
  );
}

function storeWithDictionaries() {
  const store = makeStore();
  seedStaticDictionaries(store);
  return store;
}

beforeEach(async () => {
  fetchMock = installCustomerApiTestTransport();
  await i18n.changeLanguage('en');
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('DictionaryCell', () => {
  it('shows a code as the label its dictionary gives it', () => {
    renderCell('INVESTMENT_BANK', { store: storeWithDictionaries() });

    expect(screen.getByText('Investment bank')).toBeInTheDocument();
  });

  it('reads the dictionary it is given', () => {
    renderCell('NO_CONTRACT_END_DATE', {
      dictionary: 'ts-price-condition-status',
      store: storeWithDictionaries(),
    });

    expect(screen.getByText('3 - No contract end date, no terms')).toBeInTheDocument();
  });

  it('shows a value the dictionary does not know as the service sent it', () => {
    renderCell('Bank Inwestycyjny', { store: storeWithDictionaries() });

    expect(screen.getByText('Bank Inwestycyjny')).toBeInTheDocument();
  });

  it('holds a placeholder instead of the code until the dictionary loads', async () => {
    const { container } = renderCell('INVESTMENT_BANK');

    expect(screen.queryByText('INVESTMENT_BANK')).toBeNull();
    expect(container.querySelector('[aria-hidden="true"]')).toBeInTheDocument();
    expect(await screen.findByText('Investment bank')).toBeInTheDocument();
  });

  it('shows the code when the dictionary could not be loaded', async () => {
    fetchMock.mockImplementation(
      async () => new Response(JSON.stringify({ message: 'Unavailable' }), { status: 503 }),
    );

    renderCell('INVESTMENT_BANK');

    expect(await screen.findByText('INVESTMENT_BANK')).toBeInTheDocument();
  });

  it('marks a row without a value as not available', () => {
    renderCell(null, { store: storeWithDictionaries() });

    expect(screen.getByText('–')).toBeInTheDocument();
  });
});
