# Facilities lazy preview — story 15006016

Open a customer, then **Limity → Facilities**. The table calls the proposed
Facilities HTTP endpoints; until the backend serves them, a simulated backend
answers from one flat synthetic catalogue in every build (see "Simulated
backend" below). A facility number opens the facility on its own page at
**/customers/{customerId}/facilities/{id}/{tab}**, without the customer's
navigation, with a "Wróć do: Klient" link back to the customer's facilities. Its
"Pełna struktura" tab shows the customer's facilities again, without group chips
and summary, with a customer name column. Its "Wykres" tab draws the facility's limit by
day, month or year: by default the last 31 days, the last 13 months or the last
3 years up to yesterday, and on "Pokaż dane" any range within the last 365 days,
61 months or 6 years, with the average and the highest utilization above the
chart. It saves the chart as an image and its data as an xlsx file
([contract](facilities-backend-contract.pl.md)).

The DTOs below are the frontend proposal for backend discussion. They are not
an agreed backend contract. The same DTO format is used by the simulation and
by the table's data layer.

## Transport and loaded view model

FacilityNodeDto contains:

- key: stable occurrence key, independently of the facility's id/number;
- parentKey: null for a root, otherwise its parent occurrence key;
- businessLevel: domain level 1–6; a root can start at level 3;
- hasChildren: whether the current query has direct children;
- childrenCount: the number of direct children, independent of fetched pages;
- data: FacilityRow (identity, status, group/type, dates, supplied currency
  variants and indicator information).

A node DTO never embeds children or client loading state. Unloaded or partially
loaded branches retain the supplied hasChildren/childrenCount metadata; an
empty loaded-children array is not evidence that a branch is a leaf. A sibling response
has parentKey, nodes, total and nextCursor. Cursors belong to one parent/query.
The development provider uses small offset strings to simulate them; their
production representation remains a backend decision.

FacilityRootsResponse adds asOf, independent group summaries and query-wide
view metadata: matchingCount, contextKeys, autoExpandedKeys, groupCounts and
facilityTypes. This lets search inspect descendants which the client has not
loaded and keeps counts/dictionaries independent of the loaded subset.

The FE projection FacilityNode adds children, childrenState
(unloaded/loading/loaded/error) and nextCursor. A loaded page can still have
more children. An empty children array with hasChildren=true remains expandable.
TreeDataTable accepts a separate getHasChildren accessor and onExpand intent.

Amounts remain integer minor units with original/PLN/EUR variants supplied by
the data source. The view does not calculate an exchange rate. Summaries are
independent supplied group totals, never a sum of parents and descendants.

## What the development page demonstrates

- Initially fetch a bounded root page. Root DTOs report children without
  preloading descendant rows.
- Expand one node to fetch its immediate children. Deeper branches stay
  unloaded. Leaf nodes have no expansion control.
- Cache loaded pages in the existing baseApi RTK Query cache. Collapsing and
  reopening reuses them. Query changes use separate cache entries; display
  currency changes preserve the service request and expanded branches.
- Continue a sibling page with Load more children, or continue a root page
  with Load more facilities. Child pages deliberately contain one record in
  this small example to exercise the multi-child parent. Root pages allow 50.
- Display branch loading and retry controls without making loaded rows vanish.
- Simulate each root/sibling response asynchronously with a deterministic 500 ms
  delay. The table receives no children until that response completes. RTK
  Query's abort signal cancels the pending timer before evaluating the page.
- Expand all fetches remaining root and child pages sequentially, then expands
  the complete result. Cancel expanding aborts the current request and stops
  subsequent loads. It restores the prior branch state without showing a
  request-failure message; received pages stay cached. Query changes or leaving
  the page also abort the pending expand-all request.
- Evaluate search/filters on the complete simulated service-side catalogue,
  preserve ancestor context and reveal paths for deep matches. Revealing loads
  every child page of the revealed branches, so a match on a later sibling page
  is shown too; a broad result therefore costs one request per page. The group
  summary and counts are
  explicitly independent of detailed filters/search, following the PoC choice.
- Reuse GenericDataTable field configuration, TableCell, shared date/text/link/
  status cells, TableToolbar, TableFilters, SelectFilter and TableActions.
- Keep seven indicator slots; use the IWA Popover adapter for hover/focus and
  keyboard information. The related-data dialog and facility form are examples.

All and the group filters, including Lending, use the same collapsed-root
default. Selecting a group never fetches descendants automatically. All selects
all groups; the separate Expand all action loads and expands the hierarchy.
See [ADR 0050](adr/0050-group-filters-keep-facilities-lazy.md).

## Hierarchy presentation

Rows are not indented: every depth starts at the same position. Bracket guides,
like an editor's bracket-pair guides, show the hierarchy: an expanded parent
opens a bracket in its depth colour at the top of its row, and the bracket closes
at the bottom of its last visible descendant row. Nested brackets sit side by
side in a fixed gutter. The caret is orange while a branch is closed and dark
once open. The "Basic data" column has a grey surface. See
[ADR 0054](adr/0054-flat-tree-rows-with-parent-stripes.md),
[ADR 0056](adr/0056-bracket-guides-for-tree-rows.md) and
[ADR 0057](adr/0057-bracket-guides-span-whole-rows.md).

The "Facility level" chips above the toolbar open the tree: "1, 2, 3" expands
every branch above business level three, loading the pages it needs like Expand
all does. "1" collapses the tree and "1, …, 6" equals Expand all. They are not a
filter: no row is hidden and nothing is written to the URL. Manual toggles keep
working and do not change the chosen chip. See
[ADR 0055](adr/0055-facility-level-chips-open-the-tree.md).

## Pending presentation

Facilities uses GenericDataTable's shared TableCellSkeleton renderer. Initial
loading retains configured column headers, renders placeholder rows and uses
ListToolbarSkeleton above the grid. Later queries keep the toolbar mounted and
reuse useLoadingPhase (300 ms delay, 500 ms minimum visible interval).

A pending child/root continuation adds placeholders at the requested location;
already received siblings remain visible. Placeholder nodes never enter the
transport DTO. See [ADR 0052](adr/0052-shared-pending-state-for-flat-and-tree-tables.md).

## Simulated backend

The screens call the proposed HTTP endpoints (see
[facilities-backend-contract.pl.md](facilities-backend-contract.pl.md), section 3).
`apiFetch` in `src/api/baseApi.ts` answers the paths listed in `SIMULATED_PATHS`
from `src/dev/api/simulatedApi.ts`, a lazily loaded chunk, and sends every other
request to the network. The simulated tree pages take 500 ms and honour
cancellation, like a fetch. Removing a path from the list sends its requests to
the backend; nothing else changes.

The source catalogue is flat. The complete forest used to evaluate the
simulated service query is a derived service-side model, not another transport
fixture or something sent to the table on entry.

## Remaining backend/product decisions

1. Agree actual endpoint methods, paths, DTO mapping and cursor semantics.
2. Confirm query-wide ancestry, sibling order, stable occurrence keys and
   behavior when a customer does not own higher business levels.
3. Confirm root/child page sizes and maximum volume. The tiny development
   catalogue is not a memory/throughput benchmark or a virtualization solution.
4. Confirm that the level chips should open the tree to level N rather than
   filter it, whether the backend should offer a depth-limited response for
   them, and whether group counts and summaries react to detailed filters.
5. Supply indicator destinations/availability, dictionaries, FX values and
   timestamps, real forms and XLSX export.

## Validation boundary

This workspace has no access to the private IWA components, corporate icons
or error-handling package. Vitest uses the existing IWA double plus a decorative
icon double, while TreeDataTable exercises the real public PrimeReact
implementation. InfoPopover uses IWA Popover; its controlled props were checked
against the supplied Storybook screenshots on 2026-11-09. Its test double only
renders the supplied trigger and conditional content. It does not reproduce
IWA positioning, portalling or outside-click dismissal.

Run lint and tests with the public lockfile dependencies available. Full
typecheck, production build, the production-artifact exclusion check, and
visual verification against the actual IWA package remain corporate-environment
checks. Do not interpret a passing double as passing those gates, and do not
add fake runtime package types to hide missing dependencies.
Verify IWA Popover's focus/ref behavior, dismissal, viewport-edge placement and
clipping in the horizontally scrolling table with the actual package.

Use the Node 22 version pinned in .nvmrc. When checking under Node 26, run
NODE_OPTIONS=--no-experimental-webstorage npm test so Node's experimental
localStorage does not shadow jsdom's browser storage.

The tests cover six-level expansion, non-first business roots, leaf behavior,
strict filtering and context, date bounds, URL navigation and filter drafts,
summary double-count prevention, precomputed currency variants, inactive icon
information, and interactive panel keyboard/focus behavior.

See [ADR 0046](adr/0046-facilities-hierarchy-as-a-development-poc.md).
The shared UI contract is refined by
[ADR 0047](adr/0047-shared-table-fields-cells-and-toolbar.md).

The lazy transport proposal is defined by
[ADR 0048](adr/0048-lazy-facilities-preview-data-contract.md).
