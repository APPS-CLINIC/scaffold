# ADR 0061 — Apache ECharts for charts

- **Status:** Accepted
- **Date:** 2026-12-01

## Context

Story 15299974 adds the first chart to the application: a facility's limit
and its use, day by day. The mock-up combines on one axis:

- the granted limit as a line,
- used, available and exceeded limit as one stack of bars, drawn from 0, with
  the exceeded part starting at the level of the limit,
- checkboxes next to the legend that choose the series; with none ticked, only
  the grid and the axes stay,
- the details of a day opened by a click on its column (not on hover), listing
  only the ticked series with amount and currency, closed with "x", one at a
  time,
- horizontal scrolling above 60 columns; a daily range goes up to 365 days,
- axis labels `DD Mmm YYYY` in Polish and English,
- a PNG download made in the browser.

Monthly and yearly views follow in a later story. The comparison of nine
libraries (licence, maintenance, every function above, testing in jsdom) is
kept with the story's research. Its spike candidates were PrimeReact `Chart`
(Chart.js 4) and Apache ECharts; the team chose ECharts.

## Decision

- **`echarts` 6.1.0, pinned exactly.** Licence Apache-2.0. Only the parts the
  chart uses are registered from `echarts/core`, `echarts/charts`,
  `echarts/components` and `echarts/renderers`: bar, line, grid, tooltip,
  mark line, the slider and inside data zoom, title, plain legend and the
  canvas renderer. If the company registry has another 6.x release, the pin
  and the lock file change together.
- **One wrapper, `ColumnChart`, in `src/ui/chart`.** It is imported as
  `@/ui/chart`, never through `@/ui`, so ECharts is loaded only by a screen
  that draws a chart, in that screen's lazy chunk. Feature code does not
  import `echarts`.
- **The wrapper speaks in columns and series.** A series is a bar or a line,
  with a colour, an optional stack and a visible flag. A pure function turns
  them into ECharts settings; it is tested without a browser.
- **The details of a day are a React card, not the ECharts tooltip.** The
  card sits above the clicked column with a notch on it, as in the mock-up,
  and may reach over what is above the chart. It holds what the feature
  renders: a close button, the date as its label, the amounts in a
  description list. The ECharts tooltip only shades the column under the
  pointer.
- **A hidden bar keeps its space by default** (`hiddenSeries="keep"`), so
  unticking "used" leaves "available" and "exceeded" at their heights. ECharts
  itself drops a hidden series from the stack; the wrapper keeps it as an
  invisible, silent bar. `hiddenSeries="drop"` gives the library's behaviour.
- **Scrolling.** Above 60 columns the chart shows a window of 60 with a
  scrollbar under the plot. The value axis stays in place. The window can be
  dragged, or moved with the scrollbar or Shift and the mouse wheel; the plain
  wheel scrolls the page. A new range starts at its first day.
- **Keyboard.** The chart is one focusable group with a description. The arrow
  keys, Home and End choose a day and move the window to it; Enter or Space
  opens the first one; Escape closes the details. Closing the details from
  inside them gives the focus back to the chart.
- **PNG.** A second, hidden instance draws every column, not just the window,
  with a title (facility number), a subtitle (period and currency) and a
  legend of the ticked series, at 1600 × 600 and double pixel density. The
  file is named after the facility and the period.
- **Colours.** The four series colours are fixed in the feature, after the
  mock-up. Text, grid and axis colours come from the application's CSS
  variables.
- **Amounts** arrive in minor units of the contract currency, with no
  conversion. The value axis shows whole units; the details show two decimals
  and the currency code, with every thousand grouped.
- **Until the service exists, the days come from a deterministic example**
  next to the feature. A development route,
  `/facilities/:facilityId/chart`, shows the chart for any simulated facility
  with a 31-day and a 365-day range. The page header and tabs of the final
  screen are not part of this decision.

## Consequences

- The chart route's chunk grows by about 205 KB gzipped (605 KB minified),
  measured in a build with a test double for the design system. The main
  bundle does not change.
- jsdom has no canvas. The wrapper's tests draw with the SVG renderer; feature
  and catalogue tests replace `@/ui/chart` with a double that renders one
  button per column. What the chart looks like is checked by eye only, in a
  browser and in Storybook.
- A screen reader does not read the canvas. It gets the chart's name, the
  keyboard hint and the details card, which announces the amounts of the
  chosen day.
- Another chart type (area, pie) means registering its part in the wrapper or
  writing a second wrapper next to it. ECharts updates touch one folder.
- The monthly and yearly views need only new labels (already supported by the
  label formatter) and a second line with a dashed or dotted style, which the
  series type already allows.

## Alternatives considered

- **PrimeReact `Chart` (Chart.js 4).** MIT, close to the current stack and
  with a built-in PNG. Rejected: scrolling with a value axis that stays in
  place and the click details both need code of our own, and keeping a hidden
  bar's space needs range bars instead of a stack.
- **Recharts.** Kept as the fallback. SVG with 365 × 4 elements, no built-in
  window for scrolling, and a PNG only through an SVG-to-canvas step.
- **Highcharts.** Every function is built in, but it needs a commercial
  licence.
- **AG Charts Community.** Zoom and the navigator are Enterprise features.
- **visx or D3 alone.** Every function would be our own code.

## Open questions for the service

- The shape of a day: date, granted and used amount in minor units, contract
  currency once per answer? Are days without data left out or sent as zero?
- The longest range of the daily view: 365 days, or a calendar year?
- Whether the PNG should hold the legend and the facility number, as built
  here, or the plot alone.
