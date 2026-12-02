# ADR 0001 — Record architecture decisions

- **Status:** Accepted
- **Date:** 2026-12-02

## Context

The application rests on decisions about its toolchain, source layout, state, routing and
libraries. When the reasons are not written down, every new team member rebuilds them from the
code and from old pull requests, and a decision is easy to reverse by accident.

## Decision

- Architecturally significant decisions are kept as architecture decision records (ADRs) in
  `docs/decisions/`, one Markdown file per decision, named `NNNN-short-title.md` and numbered in
  order. `README.md` in the folder lists them with their status.
- A record is short. It states the forces, the decision and its consequences, not the
  implementation; code details belong in the code.
- An accepted record is not rewritten. A changed decision gets a new record, and the old record's
  status becomes "Superseded by ADR NNNN".
- A pull request that makes an architecturally significant change adds or supersedes a record in
  the same pull request.
- ADRs 0002–0016 record the decisions the code already follows. Later records are written when
  the decision is made.

Every record uses this template:

```markdown
# ADR NNNN — Short title

- **Status:** Proposed | Accepted | Superseded by ADR NNNN | Deprecated
- **Date:** YYYY-MM-DD

## Context

The forces behind the decision: requirements, constraints, trade-offs.

## Decision

What we decided, stated plainly.

## Consequences

What becomes easier, what becomes harder, what we now live with.

## Alternatives considered

What else we looked at and why we did not choose it.
```

## Consequences

- The reasons behind the structure are in one place and are reviewed together with the code.
- Each significant change costs a short document.

## Alternatives considered

- **One architecture document.** It grows long and loses the status and history of single
  decisions.
- **Pull request descriptions only.** Hard to find later and tied to the hosting tool.
