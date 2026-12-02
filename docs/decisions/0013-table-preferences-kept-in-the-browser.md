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
  unreadable or outdated payload is dropped. A store subscription writes changes back.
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

- **Preferences stored by a service.** They would follow the user, but no service offers it yet.
  The slice and its storage function are the only parts to change when one does.
- **Native HTML drag and drop.** No keyboard support and inconsistent across browsers.
