# ADR 0005 — Source layout and module boundaries

- **Status:** Accepted
- **Date:** 2026-12-02

## Context

The application grows screen by screen. Code for one business area should live together, shared
building blocks should not depend on any business area, and a screen should load only the code
it needs.

## Decision

`src/` is split by responsibility:

| Folder          | Holds                                                                                                                  |
| --------------- | ---------------------------------------------------------------------------------------------------------------------- |
| `app/`          | The store factory, typed hooks, listener and logger middleware (ADR 0010).                                             |
| `api/`          | The single RTK Query API that every feature extends.                                                                   |
| `features/<x>/` | One business area: its endpoints, adapters from service responses to view models, types, Zod schemas, views and hooks. |
| `routes/`       | The router, the navigation manifest, the route modules of each section and the route-level pages (ADR 0008, 0009).     |
| `components/`   | The application shell: top bar, contextual sidebar, logo.                                                              |
| `ui/`           | Shared presentational components and the design-system exports, imported as `@/ui` (ADR 0006).                         |
| `i18n/`         | i18next set-up, the message catalogues and date formatting (ADR 0014).                                                 |
| `styles/`       | Global CSS and the design tokens (ADR 0007).                                                                           |
| `dev/`          | Simulated data and preview pages for screens whose service is not ready (ADR 0016).                                    |
| `test/`         | Test helpers and fixtures (ADR 0004).                                                                                  |

Rules:

- `ui/` imports no feature, no store and no API. Its components receive data and callbacks
  through props.
- Route pages import a feature through its public entry point, the feature's `index.ts`.

## Consequences

- A business area can be read, changed and removed as one folder.
- Shared components stay reusable because they cannot reach into a feature.
- With lazy routes (ADR 0008), a new screen does not grow the bundle of the others.

## Alternatives considered

None recorded when the layout was set up.
