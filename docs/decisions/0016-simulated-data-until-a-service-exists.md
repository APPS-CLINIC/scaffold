# ADR 0016 — Simulated data until a service exists

- **Status:** Accepted
- **Date:** 2026-12-02

## Context

Screens are often built before their service is ready. The team needs realistic data to build,
test and demonstrate them, and switching to the real service later must be a small, local
change that leaves no simulated code in production by accident.

## Decision

- Simulated data lives in `src/dev`. Fixtures are deterministic, contain data only and follow the
  shape the service will return. They are loaded with a dynamic `import()`, so they never enter
  the bundle of another screen.
- Simulated data passes through the same adapters as service responses, so the view cannot tell
  the difference.
- Three forms are used:
  - **Preview profile.** In development, `VITE_PREVIEW_DATA_PROFILE` seeds the RTK Query cache
    before the first render. It is guarded by `import.meta.env.DEV` and never reaches a
    production build.
  - **An endpoint answering with an example.** While a service request is not available, the
    RTK Query endpoint returns the example response instead of calling it. The endpoint and its
    callers already have their final shape; only the source of the answer changes.
  - **A preview page.** A screen whose whole service is pending, such as the Facilities preview
    at `/facilities`, runs on a simulated asynchronous transport with delays and cancellation.
    It is served in every build until its service exists, is not in the navigation and sits in
    its own lazy chunk.

## Consequences

- Screens, tests and demos are ready before their service.
- Replacing the simulation is a change in one endpoint or one route.
- Every simulated source must be removed once its service is live; `src/dev` lists what remains.

## Alternatives considered

- **Switching endpoints to a JSON mock through an environment flag.** A second transport that
  can drift from real HTTP behaviour.
- **A slice with initial entities.** A second cache next to RTK Query's.
- **Showing fixture data after a failed request.** Errors could be mistaken for live data.
- **Writing RTK Query's internal state directly.** Its state shape is not a public contract.
- **A local mock server.** Useful for fully interactive offline work, but more set-up than these
  screens need.
