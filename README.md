# Scaffold

Production-grade boilerplate for a **data-heavy React app** with **URL-driven
state**. TypeScript (strict), Vite, Redux Toolkit + RTK Query + reselect,
React Router v6, and a recommended path to list virtualization — wired together
with performance and best practices in mind.

## Stack

| Concern            | Choice                                                                                   |
| ------------------ | ---------------------------------------------------------------------------------------- |
| Build / dev server | **Vite 6** (`@vitejs/plugin-react-swc`)                                                  |
| Language           | **TypeScript** (strict, `noUncheckedIndexedAccess`, `verbatimModuleSyntax`)              |
| State              | **Redux Toolkit** + **reselect**                                                         |
| Server state       | **RTK Query** (one `baseApi`, injected endpoints)                                        |
| Routing            | **React Router v6** (aligned with IWA peer dependencies)                                 |
| URL ↔ state        | URL is the source of truth, mirrored into Redux via **listener-style sync** + middleware |
| Validation         | **Zod** (total parsing of search params)                                                 |
| Large lists        | **Virtualization** — recommended pattern (`@tanstack/react-virtual`), not bundled        |
| Styling            | CSS modules + **Tailwind CSS v3** via PostCSS (tokens mapped from CSS variables)         |
| Testing            | **Vitest** + Testing Library                                                             |
| Quality gates      | **ESLint** + **Prettier** + **Husky** + **lint-staged**                                  |
| UI library         | **IWA Components / PrimeReact** + the [`@/ui` seam](src/ui/README.md)                    |

## Architecture: URL-driven state

The core idea — **the URL is the single source of truth** for queryable view
state (search, filters, sort, pagination):

```
        write                              read
 ┌───────────────────┐             ┌─────────────────────┐
 │ useListQueryState │  navigate → │  React Router (URL)  │
 │   setQuery(...)   │             └──────────┬──────────┘
 └───────────────────┘                        │ search params change
                                              ▼
                                   ┌─────────────────────┐
                                   │   <UrlStateSync/>    │  (URL → Redux, guarded)
                                   └──────────┬──────────┘
                                              ▼
                                   urlState slice (mirror)
                                              │
                  ┌───────────────────────────┼───────────────────────────┐
                  ▼                            ▼                           ▼
        selectListQuery (reselect)    listener middleware           components read
                  │                   (prefetch next page)          via useAppSelector
                  ▼
        useGetXQuery(query)  →  RTK Query cache  →  render
```

Why this shape:

- **One-directional sync (URL → store).** Writes go through `setQuery` →
  `setSearchParams`; the URL change flows back into Redux. No two-way binding,
  so no sync loops.
- **Zod makes parsing total.** A hand-edited or stale URL can never crash the
  app — each field `.catch()`es to a default. Defaults are omitted on
  serialize, so URLs stay short and shareable.
- **The mirror exists for Redux power-ups:** reselect selectors can combine URL
  state with cache/UI state, and listener middleware can react to URL changes
  (here: prefetch the next page).
- **No flash on deep links:** `main.tsx` preloads the mirror from
  `window.location` before the first render.

## Performance notes

- **Row virtualization** is a recommended pattern for large lists: add
  `@tanstack/react-virtual` to keep DOM size O(viewport), combined with the
  **server-side pagination** already carried by the query (`page`/`pageSize`).
- **reselect** selectors return stable references → fewer re-renders.
- **Shallow-equality guard** in `UrlStateSync` avoids redundant dispatches.
- **RTK Query** dedupes/caches per query arg; the listener **prefetches** the
  next page for instant paging.
- **Manual vendor chunks** (`vite.config.ts`) for long-lived browser caching.
- SWC-based React plugin for fast dev/HMR.

## Project layout

```
src/
├─ app/                 # store, typed hooks, listener middleware, root reducer
├─ api/                 # baseApi (RTK Query root) and the paths answered by the simulator
├─ dev/                 # simulated backend answers and opt-in preview data profiles
├─ features/            # urlState/ — and your own features
│  └─ urlState/         # generic Zod list-query schema, slice mirror, selectors, sync, write hook
├─ ui/                  # stable UI seam for local primitives and IWA wrappers
├─ routes/              # router, layout, pages
├─ styles/              # global css
└─ test/                # renderWithProviders helper
```

## Getting started

```bash
npm install
npm run dev        # start the dev server
npm test           # run unit/component tests
npm run typecheck  # tsc project build (no emit)
npm run lint       # eslint
npm run build      # type-check + production build
```

> Uses **npm** with a committed `package-lock.json`. The Node version is pinned
> via `.nvmrc` and `engines.node`.

The IWA components, corporate icons, and IWA error-handling packages are private.
This workspace has no access to their registry, so a complete install, typecheck,
and production build must be verified in the corporate environment. Tests use
repository-owned IWA and icon doubles with the real public PrimeReact components.
These doubles are test-only and never replace the production dependencies.
See [the agent guide](AGENTS.md#private-design-system-dependencies-in-this-workspace)
for the validation boundary.

During `npm run dev`, requests under `/api` are proxied to `API_PROXY_TARGET`
(`http://localhost:8765` by default). The customer endpoint always uses the real
HTTP backend; search, filtering, sorting, pagination, and page metadata are not
computed in the browser.

To inspect only the initial customer view while that backend is unavailable,
create `.env.development.local` and restart Vite:

```env
VITE_PREVIEW_DATA_PROFILE=customers
```

This development-only profile seeds the transformed RTK Query cache before
React mounts and retains that default entry for the development session. It
does not replace or intercept the endpoint: changing search, filters, sorting,
pagination, or manually refreshing still calls the real backend. The preview
module and fixture are removed from production builds.

The Facilities hierarchy PoC has a separate page at `/facilities`, served in
every build until the Facilities backend exists. It demonstrates all six levels, a tree starting at business
level three, URL-driven filtering, icon information, and example detail links.
It needs no backend. It simulates lazy child pages; its root response, including
`hasChildren` and `childrenCount`, can be downloaded as JSON from the page;
the page and its fixtures load in their own lazy chunk. See
[Facilities PoC](docs/facilities-poc.md) for the proposed FE model and the
decisions still awaiting the backend contract.

## Adding a feature

Create `src/features/<name>/` and wire it into the existing seams:

```ts
// inject an endpoint onto the shared baseApi
export const xApi = baseApi.injectEndpoints({
  endpoints: (build) => ({
    getX: build.query({ query: (q) => ({ url: 'x', params: q }) }),
  }),
});
```

Read the URL-driven query state via `selectListQuery` (selector) or
`useListQueryState` (write hook), and set `VITE_API_BASE_URL` (see
`.env.example`) to point at your backend.

## Component catalogue

Run `npm run storybook` and open **http://localhost:6006** for the table/component
catalogue. It covers GenericDataTable, TreeDataTable, Facilities and shared list
controls, with isolated state and asynchronous data scenarios. Build the static
catalogue with `npm run build-storybook`; run browser interactions in headless
Chromium with `npm run test-storybook`.

Storybook imports the real private UI packages. Test doubles remain exclusive to
Vitest; this workspace's missing-package validation limitation still applies.
See [the catalogue guide](docs/storybook.md) for scenarios, commands and checks.

## UI layer

The scaffold includes the IWA Components / PrimeReact dependency stack while
keeping application-facing primitives behind `@/ui`. Evolve those exports into
thin IWA wrappers while preserving their prop contracts so feature code remains
decoupled from the vendor. See [`src/ui/README.md`](src/ui/README.md).

## AI agents

Working with GitHub Copilot, Claude Code or another coding agent? The
repository ships [`AGENTS.md`](AGENTS.md) — a distilled, agent-oriented guide
(commands, architecture rules, conventions, docs map). Copilot additionally
picks up [`.github/copilot-instructions.md`](.github/copilot-instructions.md),
which points there.
