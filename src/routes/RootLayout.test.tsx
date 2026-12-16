import { cleanup, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import i18n from '@/i18n';
import { installCustomerApiTestTransport } from '@/test/customerApiTestTransport';
import { renderWithProviders } from '@/test/renderWithProviders';
import { RootLayout } from './RootLayout';

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('RootLayout', () => {
  it('starts loading the dictionaries of the current language when the app opens', async () => {
    const fetchMock = installCustomerApiTestTransport();
    await i18n.changeLanguage('en');

    renderWithProviders(<RootLayout />);

    await waitFor(() => expect(fetchMock).toHaveBeenCalled());
    const requests = fetchMock.mock.calls.map(([request]) => request as Request);
    expect(
      requests.map((request) => [
        new URL(request.url).pathname,
        request.headers.get('Accept-Language'),
      ]),
    ).toEqual([['/api/dictionaries', 'en']]);
  });

  it('leaves out the side menu and the tabs in the header without navigation', async () => {
    installCustomerApiTestTransport();
    await i18n.changeLanguage('en');
    const tab = { name: i18n.t('nav.tab.portfolio') };
    const entries = ['/customers/23997/general-data'];

    renderWithProviders(<RootLayout />, { initialEntries: entries });
    expect(screen.getByRole('complementary')).toBeInTheDocument();
    expect(screen.getByRole('button', tab)).toBeInTheDocument();
    cleanup();

    renderWithProviders(<RootLayout navigation={false} />, { initialEntries: entries });
    expect(screen.queryByRole('complementary')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', tab)).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: i18n.t('topbar.myProfile') })).toBeInTheDocument();
  });
});
