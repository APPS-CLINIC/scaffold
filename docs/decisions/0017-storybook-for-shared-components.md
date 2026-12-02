# ADR 0017 — Storybook for shared components

- **Status:** Accepted
- **Date:** 2026-12-02

## Context

The shared components in `@/ui` (tables, filters, cells, toolbars, loading and empty states,
charts) are used by many screens and have many states: loading, empty, failed, long lists, both
languages. Reaching each state through a running screen needs the right data and many clicks.
The team needs a catalogue where every state opens directly, can be reviewed by developers,
designers and analysts, and is checked automatically for behaviour and accessibility.

## Decision

- **Storybook 10** with the React and Vite framework (`@storybook/react-vite`) and the Docs,
  accessibility (`@storybook/addon-a11y`) and Vitest (`@storybook/addon-vitest`) addons. All
  Storybook packages are pinned to the same exact version and upgraded together. Telemetry is
  off.
- **Stories live in `src/stories/`,** grouped as Guide, Tables, Table controls, Table feedback,
  Table cells and Charts. They render the application's own components from `@/ui` and its
  features, never copies of them. Example data are fixtures in the same folder.
- **Every story is isolated.** `StoryProviders` gives each story its own store from `makeStore`,
  a `MemoryRouter` with the URL synchronisation (ADR 0011), its own i18next instance, and the
  PrimeReact and toast providers. Nothing is persisted, no application-wide browser listeners are
  registered, and running requests are aborted and the cache cleared when a story unmounts.
- **Both languages.** A toolbar switch picks Polish or English. Play functions find texts through
  the chosen language's translations, so they pass in both.
- **Own Vite configuration** (`.storybook/vite.config.ts`) with the `@` alias and the
  application's stylesheets: the PrimeReact theme, PrimeIcons and `global.css`. The development
  proxy is not loaded.
- **Stories are tests.** Play functions hold interaction assertions. `npm run test-storybook`
  runs every story in headless Chromium (Vitest browser mode with Playwright) and fails on any
  accessibility violation (`a11y: { test: 'error' }`). The unit suite stays separate
  (`npm test`) and renders a few stories in jsdom through `composeStories`, so a broken story
  shows up in the fast suite too.
- **Scripts:** `npm run storybook` serves the catalogue on port 6006, and
  `npm run build-storybook` writes a static site to `storybook-static/`, which Git and Prettier
  ignore.
- Storybook and the stories are development dependencies only. The application never imports
  them.

## Consequences

- Every state of a shared component can be opened, linked and reviewed without the services or
  the whole application.
- Behaviour and accessibility are checked in a real browser. The check needs Playwright's
  Chromium (`npx playwright install chromium`) on the machine that runs it.
- Stories are code that changes with the components. A component change that breaks a story
  fails a test.
- More development dependencies; no change to the production bundle.

## Alternatives considered

- **Every scenario as an application route.** Duplicates navigation and preview code inside the
  application.
- **Components recreated inside stories.** The catalogue and the application would drift apart.
- **One shared store or mock for all stories.** Examples on one Docs page would affect each
  other.
- **The legacy Storybook test runner.** Its official support has ended; the Vitest addon is the
  supported way to run stories as tests.
