# ADR 0007 — Tailwind CSS 3 and CSS variables for styling

- **Status:** Accepted
- **Date:** 2026-12-02

## Context

IWA components are styled with Tailwind utility classes. The application's own components need
to match them, share one set of colours and stay easy to change.

## Decision

- **Tailwind CSS 3** through PostCSS (`tailwindcss` and `autoprefixer`), the major version the IWA
  components are written for. `src/styles/global.css` includes the base, components and
  utilities layers.
- `tailwind.config.js` scans `index.html`, `src` and the IWA packages, so the classes that IWA
  components use are generated too.
- **Design tokens are CSS custom properties** in `global.css` (`--surface`, `--border`,
  `--muted`, `--accent`, `--focus` and others), mapped to Tailwind colours such as `bg-surface`
  and `text-muted`. Components use the tokens, not raw colour values.
- Library components are styled through their props and PrimeReact pass-through options (`pt`).
  A global rule that reaches into a library component is the exception, scoped to the
  application's own container.
- Class names are joined with `cx`, or merged with `twMerge` when a caller may override a class.

## Consequences

- One place changes a colour across the application.
- Tailwind 4 waits until the IWA components move to it.
- Styling lives in the markup, which keeps a component and its look together.

## Alternatives considered

- **Tailwind CSS 4.** A different configuration model from the one the IWA components rely on.
- **CSS Modules only.** Would duplicate what IWA already expresses in utilities.
- **CSS-in-JS.** Runtime cost and a second styling model next to IWA's.
