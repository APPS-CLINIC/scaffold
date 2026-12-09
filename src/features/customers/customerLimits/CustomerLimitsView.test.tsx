import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import i18n from '@/i18n';
import { renderWithProviders } from '@/test/renderWithProviders';
import { mockTableContainerWidth } from '@/test/tableLayout';
import { CustomerLimitsView } from './CustomerLimitsView';
import { CUSTOMER_LIMITS_PARTS, type CustomerLimitsPart } from './customerLimits.parts';

const [summary, fm, facilities] = CUSTOMER_LIMITS_PARTS;

// The facilities have their own tests; here only their place and their customer count.
vi.mock('@/features/facilities/CustomerFacilities', () => ({
  CustomerFacilities: ({ customerId }: { customerId: string }) => (
    <p>Facilities of the customer {customerId}</p>
  ),
}));

/** The part menu, scoped so a tab is never confused with the heading of the shown part. */
function menu() {
  return within(screen.getByRole('navigation', { name: 'Limit parts' }));
}

function renderView(part: CustomerLimitsPart, onSelectPart = vi.fn()) {
  renderWithProviders(
    <CustomerLimitsView customerId="23997" part={part} onSelectPart={onSelectPart} />,
  );

  return onSelectPart;
}

beforeEach(async () => {
  await i18n.changeLanguage('en');
});

describe('CustomerLimitsView', () => {
  it('names the section and its part menu for assistive technology', () => {
    renderView(summary);

    const section = screen.getByRole('group', { name: 'Customer limits' });
    expect(within(section).getByRole('navigation', { name: 'Limit parts' })).toBeInTheDocument();
  });

  it('offers the three parts in menu order and titles the one the URL selected', async () => {
    renderView(facilities);

    for (const label of ['Limits - Summary', 'FM limits', 'Facilities']) {
      expect(menu().getByText(label)).toBeInTheDocument();
    }
    expect(screen.getByRole('heading', { level: 3, name: 'Facilities' })).toBeInTheDocument();
    expect(await screen.findByText('Facilities of the customer 23997')).toBeInTheDocument();
    expect(screen.queryByText(i18n.t('section.placeholder'))).not.toBeInTheDocument();
  });

  it('shows the FM limits in their part', async () => {
    renderView(fm);

    expect(screen.getByRole('heading', { level: 3, name: 'FM limits' })).toBeInTheDocument();
    expect(await screen.findAllByRole('heading', { level: 4 })).toHaveLength(6);
    expect(screen.queryByText(i18n.t('section.placeholder'))).not.toBeInTheDocument();
  });

  it('opens another customer on every limit type, with every section collapsed', async () => {
    mockTableContainerWidth(1200);
    // The table library adds its style sheet to the page, which jsdom cannot parse.
    const appendToHead = document.head.appendChild.bind(document.head);
    vi.spyOn(document.head, 'appendChild').mockImplementation(<T extends Node>(node: T): T => {
      if (node instanceof HTMLStyleElement) return node;
      return appendToHead(node) as T;
    });
    const user = userEvent.setup();
    const onSelectPart = vi.fn();
    const { rerender } = renderWithProviders(
      <CustomerLimitsView customerId="23997" part={fm} onSelectPart={onSelectPart} />,
    );
    await screen.findAllByRole('heading', { level: 4 });
    await user.click(
      within(screen.getByRole('group', { name: 'Limit type filter' })).getByText('Money Market'),
    );
    await user.click(screen.getByRole('switch', { name: 'Expand all' }));
    expect(screen.getAllByRole('heading', { level: 4 })).toHaveLength(2);
    expect(screen.getAllByRole('table')).toHaveLength(2);

    rerender(<CustomerLimitsView customerId="38109" part={fm} onSelectPart={onSelectPart} />);

    expect(await screen.findAllByRole('heading', { level: 4 })).toHaveLength(6);
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
  });

  it('keeps the FM limits out of the other parts', () => {
    renderView(summary);

    expect(screen.queryByRole('group', { name: 'Limit type filter' })).not.toBeInTheDocument();
    expect(screen.getByText(i18n.t('section.placeholder'))).toBeInTheDocument();
  });

  it('reports the picked part instead of switching on its own', async () => {
    const user = userEvent.setup();
    const onSelectPart = renderView(summary);

    await user.click(menu().getByText('FM limits'));

    expect(onSelectPart).toHaveBeenCalledWith(fm);
    expect(screen.getByRole('heading', { level: 3, name: 'Limits - Summary' })).toBeInTheDocument();
  });
});
