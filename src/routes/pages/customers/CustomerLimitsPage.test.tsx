import { act, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Provider } from 'react-redux';
import { PrimeReactProvider } from 'primereact/api';
import { createMemoryRouter, RouterProvider } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { makeStore } from '@/app/store';
import i18n from '@/i18n';
import { ToastProvider } from '@/ui/toast/ToastProvider';
import { CustomerLimitsPage } from './CustomerLimitsPage';

const NativeRequest = globalThis.Request;
const TEST_ORIGIN = 'https://app.test';

/**
 * The router builds a request for every navigation and hands it the abort signal of the page.
 * Not every runtime the tests run in accepts that signal, and the tests do not need it.
 */
class AbsoluteTestRequest extends NativeRequest {
  constructor(input: RequestInfo | URL, init?: RequestInit) {
    const requestInit = init ? { ...init, signal: undefined } : undefined;
    super(typeof input === 'string' ? new URL(input, TEST_ORIGIN) : input, requestInit);
  }
}

function renderAt(pathname: string) {
  const router = createMemoryRouter(
    [
      {
        path: '/customers/:id/limits/*',
        element: (
          <ToastProvider>
            <CustomerLimitsPage />
          </ToastProvider>
        ),
      },
    ],
    { initialEntries: ['/customers/23997/general-data', pathname] },
  );
  render(
    <PrimeReactProvider>
      <Provider store={makeStore()}>
        <RouterProvider router={router} />
      </Provider>
    </PrimeReactProvider>,
  );

  return router;
}

const partMenu = () => screen.queryByRole('navigation', { name: 'Limit parts' });

beforeEach(async () => {
  vi.stubGlobal('Request', AbsoluteTestRequest);
  await i18n.changeLanguage('en');
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('CustomerLimitsPage', () => {
  it('opens the first part for the bare limits address, replacing that history entry', async () => {
    const router = renderAt('/customers/23997/limits');

    await waitFor(() =>
      expect(router.state.location.pathname).toBe('/customers/23997/limits/summary'),
    );
    expect(screen.getByRole('heading', { level: 2, name: 'Limits' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 3, name: 'Limits - Summary' })).toBeInTheDocument();

    await act(async () => {
      await router.navigate(-1);
    });
    expect(router.state.location.pathname).toBe('/customers/23997/general-data');
  });

  it('shows the FM limits at their own address, so the part survives a reload', async () => {
    renderAt('/customers/23997/limits/fm');

    expect(screen.getByRole('heading', { level: 3, name: 'FM limits' })).toBeInTheDocument();
    expect(await screen.findAllByRole('heading', { level: 4 })).toHaveLength(6);
  });

  it('moves to the address of the part picked in the menu', async () => {
    const user = userEvent.setup();
    const router = renderAt('/customers/23997/limits/summary');

    await user.click(within(partMenu() as HTMLElement).getByText('FM limits'));

    await waitFor(() => expect(router.state.location.pathname).toBe('/customers/23997/limits/fm'));
    expect(await screen.findAllByRole('heading', { level: 4 })).toHaveLength(6);
  });

  it('keeps an unknown part inside the customer, without the part menu', () => {
    renderAt('/customers/23997/limits/unknown-part');

    expect(screen.getByRole('heading', { level: 2, name: 'Limits' })).toBeInTheDocument();
    expect(partMenu()).not.toBeInTheDocument();
  });
});
