import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import i18n from '@/i18n';
import { renderWithProviders } from '@/test/renderWithProviders';
import { CustomerLimitsView } from './CustomerLimitsView';
import { CUSTOMER_LIMITS_PARTS, type CustomerLimitsPart } from './customerLimits.parts';

const [summary, fm, facilities] = CUSTOMER_LIMITS_PARTS;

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

  it('offers the three parts in menu order and titles the one the URL selected', () => {
    renderView(facilities);

    for (const label of ['Limits - Summary', 'FM limits', 'Facilities']) {
      expect(menu().getByText(label)).toBeInTheDocument();
    }
    expect(screen.getByRole('heading', { level: 3, name: 'Facilities' })).toBeInTheDocument();
    expect(screen.getByText(i18n.t('section.placeholder'))).toBeInTheDocument();
  });

  it('shows the FM limits in their part', async () => {
    renderView(fm);

    expect(screen.getByRole('heading', { level: 3, name: 'FM limits' })).toBeInTheDocument();
    expect(await screen.findAllByRole('heading', { level: 4 })).toHaveLength(6);
    expect(screen.queryByText(i18n.t('section.placeholder'))).not.toBeInTheDocument();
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
