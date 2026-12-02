# ADR 0013 — Table preferences kept in the browser

- **Status:** Accepted
- **Date:** 2026-12-02

## Context

Users choose which columns a table shows and in which order. The choice should survive a reload,
and it must not break when a later release adds, renames or removes a column.

## Decision

- The choice is kept per table, keyed by the table configuration's id, as an ordered list of
  field names. Field configurations are never stored; they stay in code.
- A Redux slice, `tableSettings`, holds the choices. Before the first render it is filled from
  `localStorage`. The stored payload carries a version, and a Zod schema reads it totally: an
  unreadable or outdated payload is dropped. A listener (ADR 0010) writes the whole slice back
  after every save.
- `resolveColumnFields` applies the stored list to the table configuration. It ignores names the
  configuration no longer has and falls back to the configured columns when nothing remains.
- The settings dialog reorders columns with `@dnd-kit` (`core`, `sortable`, `utilities`): by
  pointer through a drag handle and by keyboard. The screen-reader announcements come from the
  translations.

## Consequences

- Preferences survive a reload but stay in one browser; they do not follow the user to another
  device.
- A release that changes a table's columns never breaks a stored choice.

## Alternatives considered

- **The column list in the URL.** A preference is not view state: a link would impose the
  sender's layout on the recipient, and long lists of field names would bloat every URL.
- **Component state with its own `localStorage` reads and writes.** Each table would repeat the
  logic, and nothing outside the view could read the preference.
- **PrimeReact `OrderList` or `DataTable` row reordering.** Selection-and-button reordering, or
  pointer only.
- **Native HTML drag and drop.** No keyboard path.
