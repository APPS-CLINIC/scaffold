# ADR 0017 — Chart library trial: PrimeReact Chart and Apache ECharts

- **Status:** Proposed

## Context

Story 15299974 adds the first chart to the application: a facility's granted limit and its use,
day by day. Dashboards follow, where the user sets the order and the size of the tiles, and a
chart tile can carry a filter icon that opens a popup with that chart's filters.

The charts need:

- bars, stacked bars, lines, and stacked bars under a line on one value axis;
- the values of a column shown after a click on it, not on hover;
- up to 365 days in one chart, and several charts on one screen;
- a chart that follows the size of its tile;
- a filter icon in the chart that opens a popup;
- axis labels and values in Polish and English.

The library must also have a licence the organisation can use, active maintenance, availability
from the npm registry the project installs from, support for React 19, styling through
configuration rather than CSS overrides, tests that run in Vitest with jsdom, and a bundle cost
that lazy loading keeps on the screens that draw charts.

Two libraries are the candidates: PrimeReact `Chart`, which draws with Chart.js, and Apache
ECharts.
How each one handles the filter icon, the tile size and the amount of data is clearer on a working
screen than in a table, so both are tried before one is chosen.

## Decision

- **Both libraries are tried behind one set of props.** `ChartProps` in `src/ui/chart` describes
  a chart: its kind, the columns, the series with their colours, an accessible name, the height,
  the value format and an optional filter action. `PrimeChart` draws it with PrimeReact `Chart`,
  `EChartsChart` with Apache ECharts. Feature code uses only `ChartProps`.
- **The folder is imported as `@/ui/chart`,** not through `@/ui`, so a library loads only with a
  screen that draws a chart.
- **New dependencies are pinned exactly:** `chart.js` 4.6.2 and `echarts` 6.1.0. ECharts
  registers only the parts in use through `echarts/core`. PrimeReact `Chart` comes with the
  PrimeReact version the project already uses.
- **A development screen at `/charts`,** outside the navigation, draws the same simulated data
  with both libraries side by side. Its controls set the chart kind, the tile size, the number of
  days, series and charts, and which library is shown. Each chart has a filter icon that opens a
  dialog for that chart.
- **The libraries are compared on:**
  - the four chart kinds;
  - the filter icon and its popup;
  - the values shown on click;
  - resizing with the tile;
  - 365 days and 12 charts on one screen;
  - the accessible name and keyboard access;
  - the bundle cost;
  - the configuration each one needs;
  - how they are tested.
- **When the trial ends,** the chosen wrapper stays, and the other wrapper and its dependency are
  removed. This record then becomes Accepted and names the library.

## Consequences

- During the trial both libraries are dependencies. Each loads only with a screen that draws a
  chart, so the main bundle does not change.
- jsdom has no canvas. The settings each wrapper builds are tested as pure functions, the
  wrappers are tested with the library entry mocked, and screens are tested with `@/ui/chart`
  mocked. The look of the charts is checked in the browser.
- A screen reader does not read a canvas. Each chart is an image with a name. An icon drawn inside
  the chart cannot be reached with the keyboard in either library, so a filter button in the tile
  header stays an option for dashboards.
- Because feature code depends only on `ChartProps`, the choice does not change feature code.

## Alternatives considered

- **Choosing one library without a trial.** The differences that matter for dashboards (the
  filter icon, resizing, the cost of many charts) show on a working screen.
- **Recharts.** SVG with up to 365 × 4 elements per chart.
- **Highcharts.** It needs a commercial licence.
- **ApexCharts.** The free licence ends above a revenue threshold.
- **AG Charts Community.** Zoom and the navigator are Enterprise features.
- **Nivo.** No combined bar and line chart.
- **visx or D3 alone.** Every chart would be built and maintained by hand.
- **`echarts-for-react`.** Each wrapper creates, updates and disposes its chart itself in a few
  dozen lines, with one dependency fewer to keep patched.
