# ADR 0004 — Testing with Vitest and Testing Library

- **Status:** Accepted
- **Date:** 2026-12-02

## Context

Tests must run fast on every change, resolve modules the way the application does, and check
what a user sees and does rather than how a component is built.

## Decision

- **Vitest 4** in a **jsdom** environment. Its configuration is the `test` block of
  `vite.config.ts`, so tests share the application's aliases and transforms. Globals are on, and
  `vitest.setup.ts` adds the jest-dom matchers.
- **React Testing Library** with **user-event**. Tests find elements by role and accessible
  name, the way a user or a screen reader finds them. A control whose wording is incidental to
  the test is found through its translation key (`i18n.t(key)`), so a change of copy does not
  break the test.
- Tests sit next to the code they test (`Name.test.ts`, `Name.test.tsx`). Shared helpers and
  fixtures live in `src/test`, for example rendering with a fresh store and a router.
- Every test gets its own store from the `makeStore` factory (ADR 0010). Mocks are restored after
  each test.
- Pure logic (schemas, adapters, selectors, reducers) is tested without rendering.
- CSS is not processed in tests (`css: false`). Tests check behaviour and accessible output, not
  appearance.
- Coverage is measured with V8 (`npm run test:coverage`).

## Consequences

- The suite runs without a browser and in parallel.
- Layout, styles and canvas drawing are outside what jsdom shows. They are checked in the
  browser during development and review.

## Alternatives considered

- **Jest.** A second transform configuration next to Vite's and weaker support for native ES
  modules.
- **Browser-based component tests for everything.** Closer to reality but much slower; kept for
  cases jsdom cannot cover.
