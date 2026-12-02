# ADR 0006 — IWA design system behind the `@/ui` layer

- **Status:** Accepted
- **Date:** 2026-12-02

## Context

Screens must look and behave like the organisation's other applications. The IWA design system
provides that as React components (`iwa-react-components`) built on PrimeReact, with icons in
`ing-react-icons`. Feature code should not depend on how each component is put together, so that
a design-system upgrade touches as little code as possible.

## Decision

- **IWA first.** Every control comes from IWA when IWA has one: buttons, inputs, selects,
  dialogs, chips, menus, the top bar, the snackbar, skeletons. A control IWA does not have is
  built from PrimeReact, which IWA itself uses, so it follows the same theme.
- **One import point.** `src/ui/index.ts` re-exports the IWA components the application uses,
  next to the application's own shared components: data tables, filters, toasts, headings,
  icons. Features and pages take their components from `@/ui`; an icon may be imported from its
  own package. The application shell (top bar and sidebar) uses IWA directly.
- **Own props at the boundary.** Shared components expose their own typed props. PrimeReact
  types and props do not reach feature code.
- **Icons.** Product icons come from `ing-react-icons`. Generic icons come from PrimeIcons through
  `PrimeIcon` and `createPrimeIcon`.
- **Set-up.** `PrimeReactProvider` wraps the application. The PrimeReact theme and core CSS load
  before `global.css`, so the application's utility classes can override them.
- **Toasts.** One `ToastProvider` in the root layout shows messages as the IWA snackbar; features
  call `useToast()`.

## Consequences

- The application looks consistent with the rest of the organisation's tools.
- `src/ui/index.ts` shows at a glance which design-system parts the application uses, and an
  upgrade is checked against that list.
- Components the application builds itself must follow the IWA visual language.

## Alternatives considered

- **Our own design system.** Would duplicate IWA and depart from the organisation's standard.
- **PrimeReact imported directly in features.** Couples every feature to the library and leaves
  no single place to see or change what the application uses.
