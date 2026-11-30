import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fmLimitsResponseFixture } from '@/dev/fmLimits/fmLimits.fixture';
import i18n from '@/i18n';
import { renderWithProviders } from '@/test/renderWithProviders';
import { mockTableContainerWidth } from '@/test/tableLayout';
import { FmLimitsView, type FmLimitsViewProps } from './FmLimitsView';
import { mapFmLimitsResponse } from './fmLimits.adapter';
import type { FmLimitGroup } from './fmLimits.types';

const { groups } = mapFmLimitsResponse(fmLimitsResponseFixture);

const appendToHead = document.head.appendChild.bind(document.head);

const ALL_SECTIONS = [
  'Settlement · Local',
  'Settlement · Global',
  'Pre-settlement · Local',
  'Pre-settlement · Global',
  'Money Market · Local',
  'Money Market · Global',
];

function renderView(props: Partial<FmLimitsViewProps> = {}) {
  const onExport = vi.fn();
  renderWithProviders(<FmLimitsView groups={groups} onExport={onExport} {...props} />);

  return onExport;
}

/** The names of the sections on screen, top to bottom. */
const sectionNames = () =>
  screen.queryAllByRole('heading', { level: 4 }).map((heading) => heading.textContent);

const section = (name: string) => within(screen.getByRole('region', { name }));

/** Chips and links are found by their text: their markup belongs to the design system. */
const filter = () => within(screen.getByRole('group', { name: 'Limit type filter' }));

const expandAll = () => screen.getByRole('switch', { name: 'Expand all' });

/** The first cell of every body row of a section's table, top to bottom. */
function limitNames(name: string): (string | null)[] {
  const table = section(name).getByRole('table', { name: `Limits: ${name}` });
  return within(table)
    .getAllByRole('row')
    .slice(1)
    .map((row) => within(row).getAllByRole('cell')[0]?.textContent ?? null);
}

beforeEach(async () => {
  mockTableContainerWidth(1200);
  // The table library adds its style sheet to the page, which jsdom cannot parse.
  vi.spyOn(document.head, 'appendChild').mockImplementation(<T extends Node>(node: T): T => {
    if (node instanceof HTMLStyleElement) return node;
    return appendToHead(node) as T;
  });
  await i18n.changeLanguage('en');
});

describe('FmLimitsView', () => {
  it('opens on every limit type, with the six sections in the order they arrived', () => {
    renderView();

    expect(sectionNames()).toEqual(ALL_SECTIONS);
    expect(filter().getByText('Chosen limit types: All')).toBeInTheDocument();
    for (const label of ['All', 'Settlement', 'Pre-settlement', 'Money Market']) {
      expect(filter().getByText(label)).toBeInTheDocument();
    }
  });

  it('starts with every section collapsed, still showing its totals and the chart link', () => {
    renderView();

    expect(screen.queryByRole('table')).not.toBeInTheDocument();
    expect(expandAll()).not.toBeChecked();
    for (const name of ALL_SECTIONS) {
      expect(section(name).getByRole('button', { name: `Expand limits: ${name}` })).toHaveAttribute(
        'aria-expanded',
        'false',
      );
      expect(section(name).getByText('Show chart')).toBeInTheDocument();
      expect(section(name).getByText('Granted limit')).toBeInTheDocument();
      expect(section(name).getByText('Utilized limit')).toBeInTheDocument();
    }
    expect(section('Settlement · Local').getByText('10,650,000 PLN')).toBeInTheDocument();
    expect(section('Settlement · Local').getByText('6,070,500 PLN')).toBeInTheDocument();
  });

  it('expands one section into a table of its limits, in the order they arrived', async () => {
    const user = userEvent.setup();
    renderView();

    await user.click(screen.getByRole('button', { name: 'Expand limits: Settlement · Local' }));

    expect(screen.getAllByRole('table')).toHaveLength(1);
    const table = section('Settlement · Local').getByRole('table');
    expect(
      within(table)
        .getAllByRole('columnheader')
        .map((header) => header.textContent),
    ).toEqual(['Limit name', 'Currency', 'Granted limit', 'Utilized limit']);
    expect(limitNames('Settlement · Local')).toEqual(['Today', 'Tomorrow', 'SPOT', '>SPOT']);
    const today = within(within(table).getAllByRole('row')[1] as HTMLElement);
    expect(today.getAllByRole('cell').map((cell) => cell.textContent)).toEqual([
      'Today',
      'EUR',
      '250,000.00',
      '142,500.00',
    ]);
  });

  it('collapses an expanded section again', async () => {
    const user = userEvent.setup();
    renderView();

    await user.click(screen.getByRole('button', { name: 'Expand limits: Settlement · Local' }));
    await user.click(screen.getByRole('button', { name: 'Collapse limits: Settlement · Local' }));

    expect(screen.queryByRole('table')).not.toBeInTheDocument();
    expect(section('Settlement · Local').getByText('10,650,000 PLN')).toBeInTheDocument();
  });

  it('shows every limit of a long group at once', async () => {
    const user = userEvent.setup();
    renderView();

    await user.click(screen.getByRole('button', { name: 'Expand limits: Money Market · Local' }));

    // Twelve rows: more than the ten a table page holds by default.
    expect(limitNames('Money Market · Local')).toEqual([
      'ON',
      'TN',
      '1M',
      '3M',
      '6M',
      '1Y',
      '2Y',
      '3Y',
      '5Y',
      '7Y',
      '10Y',
      '>10Y',
    ]);
  });

  it('narrows the sections to the chosen limit type', async () => {
    const user = userEvent.setup();
    renderView();

    await user.click(filter().getByText('Settlement'));

    expect(sectionNames()).toEqual(['Settlement · Local', 'Settlement · Global']);
    expect(filter().getByText('Chosen limit types: Settlement')).toBeInTheDocument();
  });

  it('shows several chosen types together, in the order the sections arrived', async () => {
    const user = userEvent.setup();
    renderView();

    await user.click(filter().getByText('Money Market'));
    await user.click(filter().getByText('Settlement'));

    expect(sectionNames()).toEqual([
      'Settlement · Local',
      'Settlement · Global',
      'Money Market · Local',
      'Money Market · Global',
    ]);
  });

  it('shows the same sections for all three types chosen as for "All"', async () => {
    const user = userEvent.setup();
    renderView();

    for (const label of ['Settlement', 'Pre-settlement', 'Money Market']) {
      await user.click(filter().getByText(label));
    }

    expect(sectionNames()).toEqual(ALL_SECTIONS);
  });

  it('returns to every type through "All" and by unselecting the last type', async () => {
    const user = userEvent.setup();
    renderView();

    await user.click(filter().getByText('Settlement'));
    await user.click(filter().getByText('All'));
    expect(sectionNames()).toEqual(ALL_SECTIONS);

    await user.click(filter().getByText('Money Market'));
    await user.click(filter().getByText('Money Market'));
    expect(sectionNames()).toEqual(ALL_SECTIONS);
    expect(filter().getByText('Chosen limit types: All')).toBeInTheDocument();
  });

  it('expands and collapses every section on screen with the switch', async () => {
    const user = userEvent.setup();
    renderView();

    await user.click(expandAll());
    expect(screen.getAllByRole('table')).toHaveLength(6);
    expect(expandAll()).toBeChecked();

    await user.click(expandAll());
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
  });

  it('expands only the sections the chips leave on screen', async () => {
    const user = userEvent.setup();
    renderView();

    await user.click(filter().getByText('Settlement'));
    await user.click(expandAll());
    expect(screen.getAllByRole('table')).toHaveLength(2);
    expect(expandAll()).toBeChecked();

    await user.click(filter().getByText('All'));
    expect(screen.getAllByRole('table')).toHaveLength(2);
    expect(expandAll()).not.toBeChecked();
  });

  it('leaves the sections the chips hide as they were when the switch is used', async () => {
    const user = userEvent.setup();
    renderView();

    await user.click(screen.getByRole('button', { name: 'Expand limits: Settlement · Local' }));
    await user.click(filter().getByText('Money Market'));
    await user.click(expandAll());
    await user.click(expandAll());
    await user.click(filter().getByText('All'));

    expect(screen.getAllByRole('table')).toHaveLength(1);
    expect(section('Settlement · Local').getByRole('table')).toBeInTheDocument();
  });

  it('offers no sorting in the table of a section', async () => {
    const user = userEvent.setup();
    renderView();

    await user.click(screen.getByRole('button', { name: 'Expand limits: Settlement · Local' }));

    const headers = section('Settlement · Local').getAllByRole('columnheader');
    expect(headers.length).toBeGreaterThan(0);
    for (const header of headers) expect(header).not.toHaveAttribute('aria-sort');
  });

  it('turns the switch on once the last section on screen is expanded by hand', async () => {
    const user = userEvent.setup();
    renderView();

    await user.click(filter().getByText('Money Market'));
    await user.click(screen.getByRole('button', { name: 'Expand limits: Money Market · Local' }));
    expect(expandAll()).not.toBeChecked();
    await user.click(screen.getByRole('button', { name: 'Expand limits: Money Market · Global' }));

    expect(expandAll()).toBeChecked();
  });

  it('keeps the chart link without an action', async () => {
    const user = userEvent.setup();
    const onExport = renderView();

    await user.click(section('Settlement · Local').getByText('Show chart'));

    expect(screen.queryByRole('table')).not.toBeInTheDocument();
    expect(sectionNames()).toEqual(ALL_SECTIONS);
    expect(onExport).not.toHaveBeenCalled();
  });

  it('asks for the download, whatever the chips are set to', async () => {
    const user = userEvent.setup();
    const onExport = renderView();

    await user.click(filter().getByText('Settlement'));
    await user.click(screen.getByRole('button', { name: 'Download (xlsx)' }));

    expect(onExport).toHaveBeenCalledOnce();
  });

  it('shows a missing amount as not available and an unknown type or scope as it arrived', async () => {
    const user = userEvent.setup();
    const [first] = groups;
    if (!first) throw new Error('The example response has no group.');
    const other: FmLimitGroup = {
      ...first,
      key: 'other',
      limitType: 'REPO',
      scope: 'REGIONAL',
      grantedTotal: null,
      limits: [{ key: '0', name: 'Today', currency: 'EUR', granted: null, utilized: 1425 }],
    };
    renderView({ groups: [other] });

    await user.click(screen.getByRole('button', { name: 'Expand limits: REPO · REGIONAL' }));

    const shown = section('REPO · REGIONAL');
    const row = within(shown.getAllByRole('row')[1] as HTMLElement);
    expect(row.getAllByRole('cell').map((cell) => cell.textContent)).toEqual([
      'Today',
      'EUR',
      '–',
      '1,425.00',
    ]);
    expect(shown.getAllByText('–')).toHaveLength(2);
  });

  it('labels the sections and formats the amounts in Polish', async () => {
    const user = userEvent.setup();
    await i18n.changeLanguage('pl');
    renderView();

    expect(sectionNames()[1]).toBe('Settlement · Globalny');
    await user.click(screen.getByRole('button', { name: 'Rozwiń limity: Settlement · Lokalny' }));

    const shown = section('Settlement · Lokalny');
    expect(shown.getByText(/^10\s650\s000 PLN$/)).toBeInTheDocument();
    expect(shown.getByRole('cell', { name: /^250\s000,00$/ })).toBeInTheDocument();
  });

  it('names the chips, the download and the pre-settlement sections in Polish', async () => {
    await i18n.changeLanguage('pl');
    renderView();

    expect(screen.getByRole('button', { name: 'Pobierz (xlsx)' })).toBeInTheDocument();

    const chips = within(screen.getByRole('group', { name: 'Filtr typów limitów' }));
    for (const label of ['Wszystko', 'Settlement', 'Pre - settlement', 'Money Market']) {
      expect(chips.getByText(label)).toBeInTheDocument();
    }
    expect(sectionNames().slice(2, 4)).toEqual([
      'Pre - settlement · Lokalny',
      'Pre - settlement · Globalny',
    ]);
  });

  it('shows a whole total without decimals and keeps the decimals of any other total', () => {
    const [first] = groups;
    if (!first) throw new Error('The example response has no group.');
    renderView({ groups: [{ ...first, grantedTotal: 1425, utilizedTotal: 1575.5 }] });

    const shown = section('Settlement · Local');
    expect(shown.getByText('1,425 PLN')).toBeInTheDocument();
    expect(shown.getByText('1,575.50 PLN')).toBeInTheDocument();
  });

  it('puts the data line it is given above the chips', () => {
    renderView({ dataAsOf: <p>As of: 12.06.2026</p> });

    const line = screen.getByText('As of: 12.06.2026');
    const chips = screen.getByRole('group', { name: 'Limit type filter' });
    expect(line.compareDocumentPosition(chips) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(
      expandAll().compareDocumentPosition(chips) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
  });

  it('holds the sections back while the limits load', () => {
    renderView({ loading: true });

    expect(sectionNames()).toEqual([]);
    expect(screen.queryByText('No limits to show')).not.toBeInTheDocument();
    expect(expandAll()).toBeDisabled();
  });

  it('reports a failed load', () => {
    renderView({ groups: [], failed: true });

    expect(screen.getByRole('alert')).toHaveTextContent('Could not load the FM limits.');
    expect(screen.queryByText('No limits to show')).not.toBeInTheDocument();
  });

  it('says so when the customer has no limits', () => {
    renderView({ groups: [] });

    expect(screen.getByText('No limits to show')).toHaveAttribute('role', 'status');
  });

  it('says that the chips left nothing to show in a message that was already in place', async () => {
    const user = userEvent.setup();
    renderView({ groups: groups.filter((group) => group.limitType === 'SETTLEMENT') });
    const inPlace = screen.getAllByRole('status');

    await user.click(filter().getByText('Money Market'));

    expect(inPlace).toContain(screen.getByText('No limits to show'));
  });
});
