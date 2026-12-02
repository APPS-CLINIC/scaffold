# ADR 0017 — Apache ECharts for charts

- **Status:** Accepted
- **Date:** 2026-12-02

## Context

Story 15299974 adds the first chart to the application: a facility's granted limit and its use,
day by day. Later stories add monthly and yearly views of the same data. The chart library has
to cover all of them:

- the granted limit as a line, and the used, available and exceeded amounts as one stack of bars,
  on one value axis;
- series switched on and off with checkboxes next to the legend;
- the details of a column opened by a click, not on hover, and closed with "x";
- horizontal scrolling above 60 columns while the value axis stays in place; a daily range goes
  up to 365 days;
- axis labels in Polish and English (`DD Mmm YYYY` for days, later `Mmm YYYY` and `YYYY`);
- a PNG download made in the browser;
- dashed and dotted lines for the monthly and yearly views.

Beyond the features, the library must have:

- a licence the organisation can use without a commercial agreement (MIT or Apache-2.0);
- active maintenance: regular releases, security fixes and wide production use;
- availability from the npm registry the project installs from;
- support for React 19 and the existing stack;
- styling through configuration rather than CSS overrides;
- tests that run in Vitest with jsdom;
- a bundle cost that lazy loading can keep on the chart screen.

## Options

| Library                         | Licence                        | Bars and line on one axis  | Details on click             | Scroll with a fixed value axis | PNG export               |
| ------------------------------- | ------------------------------ | -------------------------- | ---------------------------- | ------------------------------ | ------------------------ |
| Apache ECharts 6                | Apache-2.0                     | built in                   | built in (click events)      | built in (`dataZoom`)          | built in (`getDataURL`)  |
| PrimeReact `Chart` (Chart.js 4) | MIT                            | built in                   | own code                     | own code                       | built in                 |
| Recharts 3                      | MIT                            | built in (`ComposedChart`) | built in (`trigger="click"`) | own code                       | own code (SVG to canvas) |
| Highcharts                      | commercial                     | built in                   | built in                     | built in                       | built in                 |
| ApexCharts                      | free below a revenue threshold | built in                   | built in                     | zoom and pan only              | built in                 |
| AG Charts Community             | MIT; zoom in paid Enterprise   | built in                   | built in                     | Enterprise only                | not evaluated            |
| Nivo                            | MIT                            | no combined chart          | built in                     | own code                       | own code (SVG to canvas) |
| visx or D3                      | MIT / ISC                      | own code                   | own code                     | own code                       | own code (SVG to canvas) |

## Decision

- **Apache ECharts** (`echarts`, an Apache Software Foundation project under Apache-2.0) draws
  the application's charts.
- **Version 6.1.0, pinned exactly.** An upgrade changes `package.json` and the lock file together
  and is reviewed like any other change.
- **Only the parts in use are registered** through `echarts/core`: bar, line, grid, tooltip, mark
  line, data zoom, title, legend and the canvas renderer.
- **One wrapper, `ColumnChart` in `src/ui/chart`,** is the only code that imports `echarts`. It
  takes columns and series (a bar or a line, with a colour, an optional stack and a visible flag)
  and turns them into ECharts settings in a pure function. Feature code never builds ECharts
  options.
- **The wrapper is imported as `@/ui/chart`,** not through `@/ui`, so ECharts loads only with a
  screen that draws a chart.
- **No React binding package.** The wrapper creates, updates and disposes the chart instance
  itself.
- **ECharts draws the plot, the axes and the scrollbar.** The series checkboxes and the details of
  a column are React components in the application's style, so screen readers read them. Series
  colours are set by the feature; text, grid and axis colours come from the CSS variables
  (ADR 0007).
- **The PNG** is made in the browser with ECharts' `getDataURL`.

## Consequences

- The chunk of a chart screen grows by about 200 KB gzipped. The main bundle does not change.
- jsdom has no canvas. The option builder is tested as a pure function, the wrapper's tests draw
  with the ECharts SVG renderer, and feature tests mock the wrapper. The chart's look is checked
  in the browser.
- A screen reader does not read a canvas. The chart is a focusable group with a name and keyboard
  control, and the details of the chosen column are in the page as text.
- Another chart type (area, pie) means registering its part in the wrapper. ECharts upgrades
  touch one folder.

## Alternatives considered

- **PrimeReact `Chart` (Chart.js 4).** MIT, PrimeReact is already in the stack, and the PNG is
  built in. Rejected because scrolling with a fixed value axis and the click details both need
  code of our own.
- **Recharts.** The fallback. SVG with up to 365 × 4 elements, no built-in scroll window, and a
  PNG only through an SVG-to-canvas step.
- **Highcharts.** Every function is built in, but it needs a commercial licence.
- **ApexCharts.** The free licence ends above a revenue threshold.
- **AG Charts Community.** Zoom and the navigator are Enterprise features.
- **Nivo.** No combined bar and line chart, and still in 0.x versions.
- **visx or D3 alone.** Every function would be our own code to maintain.
- **`echarts-for-react`.** A thin binding that the wrapper replaces in a few dozen lines, with one
  dependency fewer to keep patched.
