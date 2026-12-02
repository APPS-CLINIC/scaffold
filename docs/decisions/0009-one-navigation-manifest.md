# ADR 0009 — One navigation manifest

- **Status:** Accepted
- **Date:** 2026-12-02

## Context

The top-bar tabs, the contextual sidebar, the breadcrumbs, the routes and the URL state all need
the same facts: which sections and pages exist, their paths, labels and icons, and which one is
active. Kept in several places, they drift apart.

## Decision

- `src/routes/navigation/navigation.manifest.ts` is the only place navigation is configured.
  - A **section** has an id, a path, a label key, an optional default item and a sidebar.
  - A section may have one **context**: an entity under the section, such as one customer, with
    its route parameter, its own sidebar, a breadcrumb root and a top-bar mode (`global` or
    `context`).
  - A sidebar is a flat `list` or a recursive `tree`.
  - An item may declare the permissions it requires.
- The manifest holds data only: labels are translation keys, icons are components, and it
  imports no page or feature.
- `navigation.types.ts` holds the types, and the pure function `resolveNavigation(pathname)`
  interprets the manifest: the active section, item and context. The top bar, the sidebar, the
  breadcrumbs and the URL mirror use it; the router builds its routes from the same manifest
  (ADR 0008).

## Consequences

- A new section or page is one entry, and every part of the navigation follows.
- The active tab and item are always derived from the path, never stored separately.

## Alternatives considered

- **Separate manifests for global and entity navigation.** Every shared rule would be written
  twice.
- **Entity-specific behaviour hard-coded in the top bar or sidebar.** Each new entity would
  change shared components.
- **Page components, service data or Redux actions in the manifest.** The manifest would stop
  being plain data and would pull page code into every bundle.
