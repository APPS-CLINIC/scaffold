# ADR 0010 — Redux Toolkit and RTK Query for state

- **Status:** Accepted
- **Date:** 2026-12-02

## Context

Screens read service data that several components share, react to the URL, and remember user
preferences. Each kind of state needs one clear owner, so the same value is never kept in two
places and fetching, caching and cancellation are not written by hand in every screen.

## Decision

- **Redux Toolkit** holds the application state. The store comes from a factory,
  `makeStore(preloadedState)`, so the application and every test build their own store.
- **Three kinds of state, one owner each:**
  1. **Service data belongs to RTK Query.** There is one API, `baseApi` in `src/api`. Features
     add their endpoints with `injectEndpoints`, so endpoint code loads with the feature. Each
     endpoint maps the service response to a view model in an adapter (`transformResponse`);
     components never see the service's data shapes. Cached data is dropped 60 seconds after
     its last user by default. Service data is never copied into a slice.
  2. **URL state** is mirrored, read-only, in the `urlState` slice (ADR 0011).
  3. **User preferences** live in the `tableSettings` slice and are kept in the browser
     (ADR 0013).
- State that only one component tree needs, such as an open dialog or the chips chosen on a tab,
  stays in React component state.
- Selectors combine state with `createSelector` from Reselect. Side effects that react to
  actions use the listener middleware, not thunks spread through components.
- Components use the typed hooks `useAppDispatch`, `useAppSelector` and `useAppStore`. An action
  logger runs in development builds only.

## Consequences

- Deduplication, caching, cancellation and loading states come from RTK Query instead of
  custom code.
- A new endpoint does not touch shared files: the feature injects it.
- The adapter is the one place to change when a service response changes.

## Alternatives considered

- **Redux core with hand-written thunks and caching.** Rebuilds what RTK Query provides.
- **React Query with Zustand or React context.** A good pair, but two libraries for what one
  covers.
- **Several `createApi` instances.** Loses the shared cache and its invalidation.
- **Thunks or `useEffect` for side effects.** Spreads reactive logic across components.
- **Redux-Saga or Redux-Observable.** Too heavy at this scale; the listener middleware covers the
  need.
