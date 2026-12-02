# ADR 0012 — Configuration-driven data tables and filters

- **Status:** Accepted
- **Date:** 2026-12-02

## Context

Most screens are lists: customers, limits, facilities. They share the same parts (columns, cell
formats, sorting, expanded rows, filters, a toolbar, loading states), and they must look and
behave the same everywhere.

## Decision

- **Two shared tables in `@/ui`:** `GenericDataTable` for flat lists (PrimeReact `DataTable`
  underneath) and `TreeDataTable` for hierarchies (PrimeReact `TreeTable`). Both are
  presentational: they receive rows, display state and callbacks; they do not fetch, read the
  store or navigate.
- **A table is described by a typed configuration in TypeScript,** owned by the feature. Each
  field names its label's translation key, its width, its cell component, its sort field and,
  optionally, its filter. Fields that do not fit the table's width move, from the end of the
  order, into the row's expandable details; a field marked `alwaysVisible` always stays a column.
  A table shows only the fields its configuration lists.
- **Filters are declared next to their field:** `filter: tableFilter(Control, props)`. The
  controls in `@/ui` (multi-select, multi-select searched on the service, date range, text) all
  take the same props and write the URL params they own (ADR 0011).
- **`@/ui` never fetches.** Filter options come from a hook the feature writes. Short lists load
  whole and are searched in the browser. Long lists are searched on the service and loaded a page
  at a time as the user scrolls.
- **`TableFilters`** shows the applied filters as chips and edits them in a dialog with a draft:
  Save applies everything at once, Cancel discards it.
- Cells (text, date, overdue date, status and others), the toolbar, table actions and loading
  skeletons are shared too.

## Consequences

- A new list is a configuration, an endpoint and a page.
- Columns, cells and filters are type-checked against the row type.
- A change to table behaviour is made once and reaches every list.

## Alternatives considered

- **PrimeReact imported in each feature.** Leaks the library into feature code and repeats the
  table set-up on every screen.
- **Component names or rendering instructions in JSON.** Cell components and filters are code
  and cannot be typed in JSON.
- **Expanded details built from every property of a row.** Would show fields nobody chose to
  display.
- **A table that fetches and synchronises the URL itself.** Mixes presentation with data and
  navigation policy.
