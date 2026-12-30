# MINT-59 — Make the safe execution path clear to a runner author

## Goal

Decide whether an author using the executor directly should have to
remember a separate validation call before running a scenario.

## Flow

A Node suite misspells teardown as tearDown. Setup would open a session.
Compare what happens through the [recipe](../../javascript/examples/node-test/charts.mjs)
and a direct call with a plain JavaScript object. Observe the diagnostic
and whether setup ran before the mistake surfaced.

## Constraints and acceptance evidence

- Exercise the shared rule in [core](../../javascript/src/core.ts). Show
  that a bad definition cannot silently lose cleanup on the proposed path.
  Keep the original callback error when a valid definition fails.
- Preserve collection-time feedback for Vitest and the active test context
  for Playwright. Check that a previously validated definition can be reused
  without rereading the caller's mutable object.
- Compare ordinary JavaScript, inferred TypeScript and existing explicit
  calls. Identify what would break if validation became mandatory or the
  validated type became narrower. No breaking change is authorized.

## Plan

1. Trace current callers and compare a direct call with the existing
   validation and execution pair. Assess whether a clearer example suffices.
2. If there is a real gap, sketch the smallest shared fix. Explain the
   effect on validation timing, reuse, and compatibility before adopting
   any API change. Keep malformed input variations with their common owner.

## Execution log

- 2026-12-30 — ValidatedDefinition is a readonly structural type. It
  cannot by itself establish that validateDefinition ran. Both adapters
  and the Node recipe already validate through core.

## Outcome

Pending caller evidence and a recommendation.
