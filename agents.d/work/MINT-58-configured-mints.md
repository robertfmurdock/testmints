# MINT-58 — Share configured mint construction across runners

## Goal

A maintainer can change how a configured mint extends a template or
registers disposal in one place. Users keep the same calls and inference.

## Flow

Give a member a shared login, extend it with a fresh workspace and use
the child mint. Vitest registers a callback. Playwright executes in its
active test. Both should use the same binding and disposal rules.

## Constraints and acceptance evidence

- Check the shared behavior with [template examples](../../javascript/test/template-lifecycle.test.ts).
  A child accidentally bound to its parent must lose a visible part of
  the workspace setup and fail the example.
- Keep Vitest collection-time validation and Playwright promise rejection
  observable at their native boundaries. Neither adapter may import the other.
- Compile [existing calls](../../javascript/test/types/inference.ts) including
  explicit type arguments and rejection of async registration. Check the
  emitted declarations and packed consumers with one runner installed.

## Plan

1. Compare [Vitest](../../javascript/src/vitest.ts) and
   [Playwright](../../javascript/src/playwright.ts) with the existing
   template binding. Try sharing construction and the overloads separately.
2. Keep reductions that make each decision easier to find without losing
   inference, diagnostics or compatibility. Retain local declarations if
   sharing them obscures the public contract. Record what a third runner
   would still have to implement and test.

## Execution log

- 2026-12-30 — Both adapters repeat six overloads and attach disposal and
  extension to a callable. They differ in when the definition binds and
  what invoking the mint returns.

## Outcome

Pending comparison of the shared implementation with current callers.
