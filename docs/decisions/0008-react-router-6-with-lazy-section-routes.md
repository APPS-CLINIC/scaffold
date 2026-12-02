# ADR 0008 — React Router 6 with lazy, section-scoped routes

- **Status:** Accepted
- **Date:** 2026-12-02

## Context

The application has sections (top-bar tabs), pages inside them, detail pages for one entity
(for example `/customers/:id/...`) and error pages. Each page should load only when it is
visited, and adding a page should not mean editing a long central route list.

## Decision

- **React Router 6** (`react-router-dom` 6.30), the major version the IWA components support,
  with the data router: `createBrowserRouter` and `RouterProvider`.
- `RootLayout` holds the top bar, the contextual sidebar, the toasts and the URL synchronisation
  (ADR 0011). The error routes (`/403`, `/404` and the catch-all `*`) sit outside it, on
  `ErrorLayout`.
- **Paths come from the navigation manifest** (ADR 0009). Each section is one nested route tree;
  its index route redirects to the section's default page.
- **Pages are lazy.** Each section has a `<section>.pageRoutes.tsx` module that maps its item ids
  to React Router `lazy` loaders. `pageRouteRegistry.ts` is the composition root, with one entry
  per section. The allowed item ids are derived from the manifest, so an unknown id fails type
  checking. An item without a page yet renders a placeholder.
- **Detail routes** below a section (such as `:id` and its tabs) are explicit route objects owned
  by the section's module.
- Routes are case-sensitive.

## Consequences

- Each page and the feature behind it form their own chunk.
- Adding a page is a manifest entry plus a loader in the section's module.
- A move to React Router 7 waits for the design system to support it.

## Alternatives considered

- **React Router 7 with an override of the design system's peer range.** Risks duplicate or
  incompatible router behaviour inside IWA components.
- **TanStack Router.** Strong type-safe routes and search params, but React Router is the
  lower-friction, widely known option and the one IWA works with.
- **Every page in one central registry, or loaders in the navigation manifest.** Type-safe or
  convenient, but every new page would edit a shared file, and the manifest would import page
  code.
- **Discovering route modules with `import.meta.glob`.** Less wiring, but implicit and not
  type-checked against the manifest.
