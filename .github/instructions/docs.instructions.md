---
description: 'Documentation and ADR rules for docs/'
applyTo: 'docs/**/*.md'
---

# Documentation rules (`docs/`)

- All documentation is written in **English** — like the rest of the
  repository (code, commits). Polish appears only in the `pl` locale
  messages.
- `docs/adr/` holds Architecture Decision Records — one decision per file,
  named `NNNN-kebab-title.md`, using the template of ADR 0001: **Status**,
  **Context**, **Decision**, **Consequences**, **Alternatives considered**.
  There is no date line. A record states the decision and its reasons, not
  the implementation.
- ADRs are **append-only**: never edit the substance of an accepted ADR. A
  changed decision gets a _new_ ADR that supersedes the old one; the old
  ADR's status is updated to "Superseded by ADR-XXXX".
- Every new ADR must be registered in the index table in
  `docs/adr/README.md` (number, linked title, status).
- ADR numbers are never reused — continue from the highest number in the
  index; a superseded ADR keeps its number.
- `docs/steps/` is the ordered build narrative; each step is self-contained
  and links to the ADRs it introduces. Update the relevant step when a change
  alters what a step establishes.
- Any architecturally significant change in a PR (new dependency category,
  new pattern, changed seam) requires an accompanying ADR.
