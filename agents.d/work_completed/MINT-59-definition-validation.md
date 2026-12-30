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
  cannot by itself establish that validateDefinition ran. The adapters
  and the Node recipe already validate through core.
- In a disposable consumer of the packed JavaScript build, passing a
  stored object with `tearDown` directly to `executeDefinition` opened
  the session, exercised and verified, then resolved without closing it.
  The [Node recipe](../../javascript/examples/node-test/charts.mjs)
  rejected the typo before setup. In strict TypeScript the fresh literal
  failed with TS2561, but storing it in a variable let it compile.
- Tried the validation and execution pair on structural callers.
  A definition carrying a ticket number now failed the unknown-key check.
  A setup method using `this` lost its receiver. Both worked when called
  directly. Requiring a brand in a temporary declaration also rejected
  previously valid calls with inferred types and explicit annotations.
- Validated once, changed the source exercise, then ran the snapshot twice.
  The setup getter was read once and the original callbacks ran each time.
  A failing exercise on either path preserved error identity and closed
  the session.
- Replaced a redundant `verfiy` key beside a valid `verify` with a
  [stored definition](../../javascript/test/core.test.ts) whose only
  cleanup is misspelled. Omitting the key check in a disposable build
  exposed the unexpected session opening. A generic diagnostic failed
  the assertion identifying `tearDown`. The restored example passed.
- Ran `npm test -- test/core.test.ts`, `npm run typecheck` and Biome on
  the changed files. Checked that the guidance reaches the emitted
  declarations.
- A fresh reader pointed out that unknown-key checks miss prototype
  methods. Reproduced with a class whose tearDown was never called.
  Scoped the example and [recipe](../../javascript/examples/node-test/README.md)
  to plain objects. The isolated package check passed 185 tests. Reran
  lint, type checks, the core suite and build after clarifying that scope.

## Outcome

Keep validation at registration and return the execution promise for
each attempt. Document that contract directly on the exported functions.
Automatic validation would change accepted calls. An additional execution
function would leave the same choice to the caller. Raw input can still
bypass validation, so a runner author should pass the snapshot.
