# ADR 0016 — Icons from Figma in `src/icons`

- **Status:** Accepted
- **Date:** 2026-12-28

## Context

Icons came from three places: the `ing-react-icons` package, the PrimeIcons font behind
`PrimeIcon` and `pi pi-…` classes, and SVG drawn by hand in components. The same action could
have a different icon on two screens, as "Refresh" did. Design now keeps one icon set in Figma, most of them in an
Outline and a Filled version.

## Decision

The app's icons are the SVG files exported from Figma, in **`src/icons`**, imported from
`@/icons`.

1. **Files keep their Figma names** in `src/icons/svg`, for example
   `ing_functionalities_downloadOutline.svg`. A new export replaces the file and no code changes.
2. **`src/icons/index.ts` gives each file a short name**, for example `Download`, and is the only
   place that knows the file names. Only icons in use are added.
3. **`vite-plugin-svgr` turns a file into a React component** at build time. The colours of the
   file become `currentColor`, so an icon takes the colour of the text around it; `className`
   sets its size. An icon is hidden from screen readers unless it gets an `aria-label`.
4. **`src/icons` imports nothing from the app.** `src/ui`, the features and the navigation
   manifest can all use it without an import cycle.

Outline is the default version. Filled is for places where the design shows it.

## Consequences

- `PrimeIcon`, `createPrimeIcon` and the `ing-react-icons` dependency are gone.
- The `primeicons` stylesheet is still loaded for library components that draw with it. App code
  does not use its classes.
- The toast of a failure shows the error mark of the set in place of a red cross.
- Icons that a library draws inside its own components, such as the arrows of a paginator, stay
  as the library draws them.
- An icon with white parts keeps them white. A file with colours in a `<style>` element or a
  `style` attribute would keep its colours; a test in `src/icons` fails for such a file.

## Alternatives considered

- **`<Icon name="download" />`.** A lookup by name puts every icon in the bundle and needs a
  separate list of names; a named import does neither.
- **Icons in `src/ui`.** The navigation manifest builds its icons while modules load, and through
  the `@/ui` barrel that ended in an import cycle.
- **A separate package.** Worth its versioning and publishing once a second app needs the icons.
