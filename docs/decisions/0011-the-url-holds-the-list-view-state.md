# ADR 0011 — The URL holds the list view state

- **Status:** Accepted
- **Date:** 2026-12-02

## Context

Users share links to filtered lists, use the browser's back button and refresh the page. A list
must come back exactly as it was. At the same time the URL is input anyone can edit, so it must
never break the application.

## Decision

- **Search, sorting, paging and filters of a list live in the URL.** The list's own params are
  `q`, `sort`, `dir`, `page` and `pageSize`. Every other param is a filter, named like the service
  param it becomes and repeated once per value, for example
  `?status=ACTIVE&status=ARCHIVAL&reviewDate.from=2026-01-01`.
- **Parsing is total.** A Zod schema reads the search params; an invalid value falls back to its
  default and never throws. Filter values are trimmed, deduplicated, sorted and capped, so the
  same choice always gives the same URL and the same request cache key. Defaults are left out of
  the URL.
- **Each feature validates its own filters again** with its own Zod schema before it builds a
  request. Params it does not know stay in the URL and never reach its endpoint.
- **Components change the URL, never the store.** `useListQueryState().setQuery` writes the
  query, and a change of filter or search goes back to page 1.
- **The URL is mirrored into Redux one way.** `UrlStateSync`, mounted once in the root layout,
  writes the parsed query and the route identity (section, item, path) to the `urlState` slice,
  so selectors and listeners can use them. The mirror is filled from the browser location before
  the first render, so a deep link never sends a request with default values first.

## Consequences

- Links, back, forward and refresh all restore the view.
- A hand-edited or old link still opens a working list.
- A feature adds filters without changing the shared schema.

## Alternatives considered

- **List state only in Redux or component state.** Lost on reload and not shareable.
- **A two-way binding between URL and store.** Invites synchronisation loops.
- **Parsing `URLSearchParams` by hand, or a validator that throws.** Verbose and fragile; one bad
  link would break the screen.
- **Unbounded filter keys and values.** Untrusted input would reach requests unchecked.
- **Sending default values first and synchronising after mount.** A deep link would trigger a
  wasted request with the defaults.
