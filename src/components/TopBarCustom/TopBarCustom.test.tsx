import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useLocation, useNavigate } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import i18n from '@/i18n';
import { renderWithProviders } from '@/test/renderWithProviders';
import { TopBarCustom } from './TopBarCustom';

function LocationProbe() {
  return <output aria-label="Current path">{useLocation().pathname}</output>;
}

function OpenCustomerList() {
  const navigate = useNavigate();
  return (
    <button type="button" onClick={() => navigate('/customers/all')}>
      Open customer list
    </button>
  );
}

describe('TopBarCustom', () => {
  it('preserves the existing IWA top-bar presentation and utility actions', () => {
    const { container } = renderWithProviders(<TopBarCustom />, {
      initialEntries: ['/customers/42/general-data'],
    });

    const bar = container.firstElementChild?.firstElementChild;
    expect(bar).toHaveClass('px-6', 'py-2');
    // Room under the items, so the tabs do not cover the bottom of a clicked item's ring.
    expect(bar).toHaveClass('gap-1');
    expect(
      screen.getByRole('button', { name: i18n.t('topbar.recentlyViewed') }),
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: i18n.t('topbar.quickSearch') })).toBeInTheDocument();
  });

  it.each(['topbar.recentlyViewed', 'topbar.quickSearch', 'topbar.myProfile'] as const)(
    'draws the icon of %s in a ring',
    (labelKey) => {
      renderWithProviders(<TopBarCustom />);

      const icon = screen.getByRole('button', { name: i18n.t(labelKey) }).querySelector('svg');
      expect(icon?.parentElement).toHaveClass('rounded-full', 'border');
    },
  );

  it.each(['/customers/42', '/customers/42/general-data', '/customers/42/general-data/record-7'])(
    'keeps the global Customers tab active for customer path %s',
    (pathname) => {
      renderWithProviders(
        <>
          <TopBarCustom />
          <LocationProbe />
        </>,
        { initialEntries: [pathname] },
      );

      expect(screen.getByRole('button', { name: i18n.t('nav.tab.customers') })).toHaveAttribute(
        'aria-selected',
        'true',
      );
      expect(screen.getByRole('button', { name: i18n.t('nav.tab.portfolio') })).toBeVisible();
      expect(
        screen.queryByRole('button', {
          name: i18n.t('nav.customerDetail.generalData'),
        }),
      ).toBeNull();
      expect(
        screen.queryByRole('button', {
          name: i18n.t('nav.customerDetail.cddCrsFatca'),
        }),
      ).toBeNull();
    },
  );

  it('uses configured global destinations when leaving a customer deep link', async () => {
    const user = userEvent.setup();
    renderWithProviders(
      <>
        <TopBarCustom />
        <LocationProbe />
      </>,
      { initialEntries: ['/customers/42/general-data/record-7'] },
    );

    await user.click(screen.getByRole('button', { name: i18n.t('nav.tab.portfolio') }));
    expect(screen.getByLabelText('Current path')).toHaveTextContent('/portfolio/dashboard');
  });

  it('keeps the same global tabs after returning from customer detail to L0', async () => {
    const user = userEvent.setup();
    renderWithProviders(
      <>
        <TopBarCustom />
        <OpenCustomerList />
      </>,
      { initialEntries: ['/customers/42'] },
    );

    const beforeLabels = screen
      .getAllByRole('button')
      .filter((button) => button.hasAttribute('aria-selected'))
      .map((button) => button.textContent);
    await user.click(screen.getByRole('button', { name: 'Open customer list' }));

    expect(
      screen
        .getAllByRole('button')
        .filter((button) => button.hasAttribute('aria-selected'))
        .map((button) => button.textContent),
    ).toEqual(beforeLabels);
    expect(screen.getByRole('button', { name: i18n.t('nav.tab.customers') })).toHaveAttribute(
      'aria-selected',
      'true',
    );
  });

  it('navigates a global tab to its configured default destination', async () => {
    const user = userEvent.setup();
    renderWithProviders(
      <>
        <TopBarCustom />
        <LocationProbe />
      </>,
      { initialEntries: ['/portfolio/dashboard'] },
    );

    await user.click(screen.getByRole('button', { name: i18n.t('nav.tab.customers') }));
    expect(screen.getByLabelText('Current path')).toHaveTextContent('/customers/all');
  });
});

describe('TopBarCustom menus', () => {
  beforeEach(async () => {
    await i18n.changeLanguage('pl');
  });

  afterEach(async () => {
    await i18n.changeLanguage('pl');
    window.localStorage.clear();
  });

  function renderBar() {
    renderWithProviders(
      <>
        <TopBarCustom />
        <button type="button">Elsewhere</button>
      </>,
      { initialEntries: ['/customers/42'] },
    );
  }

  it('closes an open menu on a click off the bar', async () => {
    const user = userEvent.setup();
    renderBar();

    await user.click(screen.getByRole('button', { name: 'Polski' }));
    expect(screen.getByRole('menu')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Elsewhere' }));
    expect(screen.queryByRole('menu')).toBeNull();

    // It opens again after that.
    await user.click(screen.getByRole('button', { name: 'Polski' }));
    expect(screen.getByRole('menu')).toBeInTheDocument();
  });

  it.each([
    ['Polski', 'Mój profil', 'Ustawienia'],
    ['Mój profil', 'Polski', 'English'],
  ])('closes the menu of %s when %s is clicked, which opens', async (first, second, option) => {
    const user = userEvent.setup();
    renderBar();

    await user.click(screen.getByRole('button', { name: first }));
    await user.click(screen.getByRole('button', { name: second }));

    // One menu: the one of the second item.
    expect(within(screen.getByRole('menu')).getByText(option)).toBeInTheDocument();

    // A second click on the same item still closes its own menu.
    await user.click(screen.getByRole('button', { name: second }));
    expect(screen.queryByRole('menu')).toBeNull();
  });

  it('closes an open menu on a click on an item without a menu', async () => {
    const user = userEvent.setup();
    renderBar();

    await user.click(screen.getByRole('button', { name: 'Polski' }));
    await user.click(screen.getByRole('button', { name: i18n.t('topbar.quickSearch') }));

    expect(screen.queryByRole('menu')).toBeNull();
  });

  it('closes an open menu on Escape', async () => {
    const user = userEvent.setup();
    renderBar();

    await user.click(screen.getByRole('button', { name: 'Polski' }));
    await user.keyboard('{Escape}');

    expect(screen.queryByRole('menu')).toBeNull();
  });

  it('closes an open menu when a tab is picked', async () => {
    const user = userEvent.setup();
    renderBar();

    await user.click(screen.getByRole('button', { name: 'Polski' }));
    await user.click(screen.getByRole('button', { name: i18n.t('nav.tab.portfolio') }));

    expect(screen.queryByRole('menu')).toBeNull();
  });

  it('still switches the language picked in the menu', async () => {
    const user = userEvent.setup();
    renderBar();

    await user.click(screen.getByRole('button', { name: 'Polski' }));
    await user.click(screen.getByRole('menuitem', { name: 'English' }));

    expect(i18n.resolvedLanguage).toBe('en');
    expect(screen.queryByRole('menu')).toBeNull();
  });
});
