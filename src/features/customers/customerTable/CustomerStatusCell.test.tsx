import { screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { makeStore } from '@/app/store';
import { createCustomerResponseFixture } from '@/dev/previewData/customers.fixture';
import { dictionariesApi } from '@/features/dictionaries';
import i18n from '@/i18n';
import { installCustomerApiTestTransport } from '@/test/customerApiTestTransport';
import { seedStaticDictionaries } from '@/test/customerFilterDictionaries.fixture';
import { renderWithProviders } from '@/test/renderWithProviders';
import { mapCustomerResponse } from '../customers.adapter';
import { CustomerStatusCell } from './CustomerStatusCell';

let fetchMock: ReturnType<typeof installCustomerApiTestTransport>;

function renderStatusCell(status: string, store = makeStore()) {
  const row = mapCustomerResponse(createCustomerResponseFixture(1, 'ACME', { status }));
  return renderWithProviders(
    <CustomerStatusCell
      row={row}
      field="status"
      value={row.status}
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

describe('CustomerStatusCell', () => {
  it('labels each status by the dictionary', () => {
    const store = storeWithDictionaries();

    const { unmount } = renderStatusCell('ACTIVE', store);
    expect(screen.getByText('Active')).toBeInTheDocument();
    unmount();

    renderStatusCell('ARCHIVAL', store);
    expect(screen.getByText('Archival')).toBeInTheDocument();
  });

  it('holds a placeholder instead of the code until the dictionary loads', async () => {
    const { container } = renderStatusCell('ACTIVE');

    expect(screen.queryByText('ACTIVE')).toBeNull();
    expect(container.querySelector('[aria-hidden="true"]')).toBeInTheDocument();
    expect(await screen.findByText('Active')).toBeInTheDocument();
  });

  it('shows the code when the dictionary could not be loaded', async () => {
    fetchMock.mockImplementation(
      async () => new Response(JSON.stringify({ message: 'Unavailable' }), { status: 503 }),
    );

    renderStatusCell('ACTIVE');

    expect(await screen.findByText('ACTIVE')).toBeInTheDocument();
  });

  it('shows the code of a status the dictionary has no label for', () => {
    const store = makeStore();
    store.dispatch(
      dictionariesApi.util.upsertQueryEntries([
        {
          endpointName: 'getStaticDictionaries',
          arg: 'en',
          value: { 'customer-status': [{ code: 'ACTIVE', label: 'Active' }] },
        },
      ]),
    );

    renderStatusCell('ARCHIVAL', store);

    expect(screen.getByText('ARCHIVAL')).toBeInTheDocument();
  });

  it('marks a customer without a known status as not available', () => {
    renderStatusCell('unexpected', storeWithDictionaries());

    expect(screen.getByText('–')).toBeInTheDocument();
  });
});
