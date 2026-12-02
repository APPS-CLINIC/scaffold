# ADR 0015 — Static dictionaries shared by the whole application

- **Status:** Accepted
- **Date:** 2026-12-02

## Context

Statuses, types and similar codes need labels in the user's language, in tables, details and
filters of many screens. The service provides them as static dictionaries. They change rarely
and are small.

## Decision

- `src/features/dictionaries` owns the request and its cache. One request,
  `GET /api/dictionaries`, returns every static dictionary in the requested language.
- The request is made once per language and kept for an hour. The root layout starts it when
  the application opens, without waiting for it, and keeps it for the whole session. A change of
  language loads the labels of the new language. When the service has no labels in the
  chosen language, the request is repeated in Polish.
- Features read a dictionary by name with `useDictionary(name)`. It returns the entries, a
  `labelOf(code)` lookup, and the `loading` and `failed` states. The names are listed once, in
  `STATIC_DICTIONARY`.
- Codes are the values in URLs, filters and requests; labels are for display only.
- Only the value that needs a label waits for it, behind a placeholder. The rest of the row or
  view shows as soon as its own data arrives.

## Consequences

- One small request serves every screen, and labels are always in the current language.
- A screen that needs a new dictionary adds its name and calls the hook.

## Alternatives considered

- **Labels in the frontend catalogues.** They would duplicate the service's data and drift from
  it.
- **One request per dictionary and screen.** More requests for the same data.
