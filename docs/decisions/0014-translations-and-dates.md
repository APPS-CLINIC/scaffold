# ADR 0014 — Translations and dates

- **Status:** Accepted
- **Date:** 2026-12-02

## Context

The application is used in Polish and English. Every text on screen must exist in both, a
missing translation should fail the build rather than show a key, and dates must follow the
user's language.

## Decision

- **i18next with react-i18next.** Polish is the default and fallback language; English is the
  second. Both catalogues are bundled, so start-up is synchronous.
- **Flat, dot-separated keys** (`keySeparator: false`) with `{{name}}` interpolation. The Polish
  catalogue defines the key type, the English catalogue is typed as `Record<MessageKey, string>`,
  and `i18next.d.ts` types `t()`. A missing or misspelt key fails type checking.
- **Every interface text goes through a key.** Data from services is shown as the service sends
  it; codes the frontend labels itself are translated by code.
- **The user picks the language in the top bar.** The choice is stored in `localStorage`, the
  application starts in it (else in Polish), and `<html lang>` follows it. The language is not
  part of the URL. Data that depends on the language, such as dictionaries (ADR 0015), is loaded
  again after a change.
- **Dates.** Services send calendar dates as `yyyy-MM-dd`. `date-fns` parses, validates and
  compares them, imported one function at a time. Display uses `Intl.DateTimeFormat` with the
  active language. Both live in `src/i18n/dateFormats.ts`, which components call.

## Consequences

- Adding a language is a new catalogue that the compiler checks against Polish.
- Translation keys show in the code instead of the texts themselves.

## Alternatives considered

- **FormatJS (react-intl).** ICU messages are more expressive than the application needs.
- **Day.js or Moment.js for dates.** Moment is in maintenance mode; Day.js relies on plugins for
  the validation the application needs. `date-fns` is tree-shakeable and works on plain `Date`.
