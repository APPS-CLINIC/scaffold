# ADR 0003 — Code quality gates

- **Status:** Accepted
- **Date:** 2026-12-02

## Context

Review time should go to behaviour and design, not to formatting or mistakes a tool can find.
The checks must be the same for every developer and must run before code reaches review.

## Decision

- **ESLint 9** with a flat configuration (`eslint.config.js`): the ESLint and typescript-eslint
  recommended rules, the React Hooks rules (`rules-of-hooks` as an error, `exhaustive-deps` as a
  warning), `react-refresh`, `consistent-type-imports` with inline type imports, and unused
  variables as errors unless their name starts with `_`. `eslint-config-prettier` turns off the
  rules that Prettier owns.
- **Prettier 3** formats code and documents: single quotes, semicolons, trailing commas, a line
  width of 100.
- **Husky** runs **lint-staged** before each commit: ESLint with `--fix` and Prettier on staged
  TypeScript files, Prettier on JSON, CSS, Markdown and HTML.
- A change is ready for review when these pass: `npm run typecheck`, `npm run lint`,
  `npm run format:check`, `npm test` and `npm run build`.

## Consequences

- Formatting is never discussed in review, and diffs hold only real changes.
- The commit hook can be bypassed. The npm scripts are the gate; the hook only runs the fast
  part of it early.

## Alternatives considered

- **ESLint stylistic rules instead of Prettier.** More configuration for the same result.
- **Checks only in the build pipeline.** Mistakes would surface after the push instead of before
  the commit.
