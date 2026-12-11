# ADR 0015 — Apache ECharts for charts

- **Status:** Accepted
- **Date:** 2026-12-08

## Context

The facility view gets a chart of the granted limit and its use: stacked bars under a line,
series switched on and off with checkboxes, the values of a column shown after a click on it,
and an export to PNG. One chart shows up to 365 days, so above 60 columns it has to scroll
sideways. Dashboards with chart tiles come later.

Two libraries were tried on the same data behind the same props in `src/ui/chart`: PrimeReact
`Chart`, which draws with Chart.js, and Apache ECharts.

## Decision

We draw charts with **Apache ECharts**, behind `src/ui/chart`, exported from `@/ui` as `Chart`,
which loads the library with the first chart drawn.

1. **Scrolling is built in.** ECharts has a slider (`dataZoom`) that moves a window of 60 columns.
   Chart.js has no scroll bar: we would write one ourselves and move the axis range on every
   scroll.
2. **Less code of our own.** Icons in the chart, such as a filter, are toolbox settings in ECharts.
   With PrimeReact `Chart` the icon, its clicks and its cursor are a plugin we write, and so is
   scrolling.
3. **Lower maintenance costs.** Custom Chart.js plugins for chart controls and scrolling would
   need to be maintained and tested as the libraries evolve. ECharts provides these features
   through built-in APIs, reducing the amount of custom code and the risk of compatibility issues
   during upgrades.
4. **Export.** `getDataURL` returns a PNG with a chosen pixel density (`pixelRatio`), with a
   background colour or a transparent one, for example to paste into a presentation. The
   toolbox and the scroll bar can be left out of the image.

`echarts` is pinned to an exact version and only the parts in use are registered through
`echarts/core`.

## Consequences

- ECharts is larger: the parts in use are about 191 KB gzip, against about 72 KB for Chart.js.
  It loads only with a screen that draws a chart.
- The series checkboxes, the unit and the card with a column's values are React components
  around the chart, the same for every chart. The library draws only the plot.
- ECharts does not give the width of the bars in a column. The outline of a clicked column
  computes it from ECharts' default gaps between bars, so an update that changes those gaps
  means checking the outline.
- jsdom has no canvas: the chart settings are built by a pure function and tested as data; the
  wrapper is tested with ECharts mocked. The look is checked in the browser.
- A canvas is not readable by a screen reader, and the scroll bar and the toolbox icons cannot be
  reached with the keyboard. Each chart is an image with a name.
- Feature code depends only on `Chart` and its props from `@/ui`, not on ECharts.

## Alternatives considered

- **PrimeReact `Chart` (Chart.js).** Smaller, and part of PrimeReact, but scrolling and the icons
  in the chart would be our own code to keep up with every update (points 1–3).
- **Recharts.** SVG with up to 365 × 4 elements per chart.
- **Highcharts.** Needs a commercial licence.
- **ApexCharts.** The free licence ends above a revenue threshold.
- **AG Charts Community.** Zoom and the navigator are Enterprise features.
- **`echarts-for-react`.** Our wrapper creates, updates and disposes the chart in a few dozen
  lines, with one dependency fewer to keep patched.
