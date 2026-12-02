# ADR 0002 — Node, npm, Vite and strict TypeScript

- **Status:** Accepted
- **Date:** 2026-12-02

## Context

The application is a single-page React application. It needs a fast development server, a
production build that splits code by screen, and a type system that catches mistakes before
review.

## Decision

- **Runtime and packages.** Node.js 20.11 or newer (`engines` in `package.json`) and npm with the
  committed `package-lock.json`. `npm ci` installs exactly what the lock file names.
- **React 19.1** with the React DOM client.
- **Vite 6** is the development server and the bundler, with `@vitejs/plugin-react-swc`: SWC
  compiles TypeScript and JSX and gives Fast Refresh in development.
  - `@/` resolves to `src/` in the application, the tests and the type checker.
  - The build targets ES2022 and writes source maps.
  - React with the router, and Redux, go to long-lived vendor chunks. Pages are split by route
    (ADR 0008).
  - The API root comes from `VITE_API_BASE_URL` (default `/api`); versioned endpoints sit under
    `/v1`. In development Vite forwards `/api` to `API_PROXY_TARGET`.
- **TypeScript 5 in strict mode**, with project references: `tsconfig.app.json` for the
  application and its tests, `tsconfig.node.json` for configuration files. Beyond `strict`:
  `noUncheckedIndexedAccess`, `noUnusedLocals`, `noUnusedParameters`,
  `noFallthroughCasesInSwitch`, `noImplicitOverride`, `noUncheckedSideEffectImports` and
  `verbatimModuleSyntax`.
- SWC removes types without checking them. `npm run typecheck` (`tsc -b`) checks them, and
  `npm run build` runs it before `vite build`.

## Consequences

- The development server starts and refreshes quickly. Type checking is a separate step that the
  quality gates run (ADR 0003).
- With `noUncheckedIndexedAccess` every array and record read may be `undefined`. That costs a
  few guards and removes a common class of runtime errors.
- `verbatimModuleSyntax` requires `import type` for types; ESLint enforces it.

## Alternatives considered

- **Create React App.** Effectively unmaintained, slow, with an opaque configuration.
- **Next.js.** Brings server rendering, routing and server conventions the application does not
  need.
- **webpack from scratch.** Full control at the highest maintenance cost.
- **The Babel-based `@vitejs/plugin-react`.** Works, but SWC is faster.
- **pnpm.** Faster and with a stricter `node_modules`, but one more tool to install and pin.
- **Yarn Plug'n'Play.** Capable, but brings editor and tooling friction.
- **One loose `tsconfig.json`.** Mixes browser and Node types.
- **`strict` without the extra flags.** Leaves unchecked index access to code review.
