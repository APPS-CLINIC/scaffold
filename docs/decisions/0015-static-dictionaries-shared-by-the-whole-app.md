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

- **Loading a dictionary only when a view first needs it.** The first table would open with
  placeholders in several columns.
- **Holding a view until the dictionaries arrive.** A slow dictionary request would hide data
  that is already there.
- **Frontend translations as a fallback for service labels.** Two sources of one label drift
  apart.
- **One request per dictionary.** The service serves them all from one endpoint; the hook asks
  by name, so this can change without touching the views.
