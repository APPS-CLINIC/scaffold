# ADR 0060 — FM limits loaded once and narrowed in the browser

- **Status:** Accepted
- **Date:** 2026-11-25

## Context

Story 15146864 adds the "FM limits" screen to the customer: the limits of
three types (settlement, pre-settlement, money market), each for the local
entity and for the whole group. That makes six groups, shown as collapsible
sections with one table each. Four chips narrow the screen to the chosen
types.

The service has no endpoint for these limits yet, and the frontend is built
first. The story sets the working assumption: the service returns everything at
once and the frontend filters locally. Its second acceptance criterion asks for
the integration assumptions in writing, which is this record.

What refinement settled:

- The data is small and fixed in shape: four limits in a settlement group, ten
  in a pre-settlement or money market group. Nothing is paged.
- The order of the groups and of the limits inside a group is fixed by the
  business. The service owns that order; the frontend must not add ordering
  logic of its own.
- The chips are not URL filters. They work like the due-date chips of the
  customer's review dates: local state of the view.
- The export always holds every limit type, whatever the chips show.
- The frontend must tell the groups apart by a type field, never by their
  labels.

What refinement left open is the shape of the answer: one flat list of groups,
or separate lists for the local and the global scope.

## Decision

- **One request per customer.** `GET /customers/{id}/fm-limits` returns every
  group. Choosing a chip sends nothing; "Refresh" repeats the request.
- **A flat list of groups in display order.** Each group carries `limitType`
  (`SETTLEMENT`, `PRE_SETTLEMENT`, `MONEY_MARKET`) and `scope` (`LOCAL`,
  `GLOBAL`), its two totals with their currency, and its limits in display
  order. The frontend renders groups and limits exactly as they arrive. It does
  not sort, group or page them.
- **The chips filter by `limitType`.** No type chosen means all. Several types
  can be chosen; choosing all three shows the same sections as "All", except a
  group of a type that has no chip. The choice and the expanded sections are
  view state: they are lost when the user leaves the part or opens another
  customer.
- **"Expand all" acts on the sections on screen.** A section the chips hide
  keeps the state the user gave it.
- **Totals come from the service.** The limits of a group can be in a currency
  other than the totals, so the frontend never sums them.
- **Labels of types and scopes are frontend translations** keyed by the codes.
  A code without a translation is shown as it arrived. Limit names ("Today",
  ">SPOT", "1M") are shown as sent.
- **The export is a second request,**
  `GET /customers/{id}/fm-limits/export`, with the language in
  `Accept-Language` and no limit type. The service builds the file. One
  download runs at a time: a click while one is on its way is ignored. On this
  screen the action reads "Pobierz (xlsx)", as in the mock-up; the lists keep
  "Pobierz (.xlsx)".
- **Until the endpoint exists, the request is answered from an example
  response** kept in `src/dev/fmLimits`. Only `fmLimits.api.ts` knows this:
  replacing its `queryFn` with a `query` switches the screen to the service.
  The export already calls the proposed address, so it reports a failure until
  the service has it.
- **"As of" shows the day the answer names** (`asOf`). A time sent after the
  day is left out; the day is read as written, without a time zone. Without a
  day, or with a value that is not a date, the line shows when the answer
  arrived, as on the other parts of the customer.
- **A field left out of the answer counts as empty.** A missing amount is
  shown as not available instead of a broken number.
- The limits section gets a part menu like the reviews section: "Limits -
  Summary", "FM limits" and "Facilities", each with its own URL segment. Only
  "FM limits" has content in this story.
- The table is the existing `GenericDataTable` with its paginator hidden, as
  every limit of a group fits on one page.

## Consequences

- Narrowing the screen is instant and needs no service work.
- A new limit type from the service appears under "All" with its code as the
  heading, and gets a chip only after a frontend change.
- If the service answers in another order, the screen shows that order. The
  order is part of the contract, and the adapter test states it.
- The example response ships in every build, in its own lazy chunk, until the
  endpoint exists. Every customer shows the same example amounts, and the
  screen does not say that they are examples.
- Whether the paged table of the design system shows more than ten rows with
  its paginator hidden can only be seen in the corporate environment. The
  example money market groups have twelve rows for that check.
- "Show chart" is on every section and does nothing yet.
- The export cannot be tried end to end before the service has it.

## Alternatives considered

- **An object with a `local` and a `global` list.** The screen alternates the
  scopes (settlement local, settlement global, pre-settlement local, …), so
  the frontend would have to interleave two lists and own the order. Rejected
  for the flat list; it is easy to revisit, as only the adapter reads the
  shape.
- **One request per chip.** Rejected: every view needs the same small data set,
  and the export ignores the chips anyway.
- **Chips in the URL.** Rejected for now: the URL filters belong to the list
  tables, and the customer's other chips are local as well. It can be added if
  a narrowed view has to be shared by link.
- **Sorting on the frontend by a dictionary of limit names.** Rejected: it
  duplicates an order the service already has to produce.
- **A separate table component without paging.** Rejected: the generic table
  already gives the columns, the loading rows and the narrow-screen fallback.

## Open questions for the service

- Are the totals above each table sent by the service, and in which currency?
- Is `asOf` the business day of the data? What is sent when a day's data is
  missing: the last known values, an empty group, or no group?
- Are amounts sent as decimal numbers in the main unit, as assumed here? The
  Facilities proposal uses minor units; both should end the same way.
- Are the limit names fixed and the same in every language?
- Does a customer without FM limits get an empty list or an error?
