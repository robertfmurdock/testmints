# MINT-54 — Try one mint under node:test

[Adoption report #711](https://github.com/robertfmurdock/testmints/issues/711)

## Goal

Show a Node suite owner how much integration they must maintain to adopt
one scenario while keeping discovery, assertions and shared browser ownership.
Decide whether a local function suffices.

## Flow

Keep an ordinary test beside a mint. Return the executor promise from
the named Node test and pass the test signal. Share a browser through
runner hooks. Give each concurrent scenario a fresh scoped page.
Fail one export while the other page is still in use.

## Constraints and acceptance evidence

- Run the example with Node's name filter and inspect the native result
  from outside the failing test. Check the original source location and
  assertion diff. Dropping the promise must be detectable.
- Observe each page closing once and the browser closing after both uses.
  Check that a rejected export remains identifiable if release also fails.
  Use explicit coordination to distinguish a surviving sibling from early cleanup.
- Try cooperative cancellation. Record what Node reports separately from
  when cleanup finishes. Passing a signal cannot force work to settle.
  [MINT-30](MINT-30-owned-tasks.md) covers sibling tasks within one exercise.
- Compare native diagnostics with the phase information obtainable through
  public hooks. Identify missing evidence before promising adapter reports.

## Plan

1. Use the [root exports](../../javascript/src/index.ts) in a runnable ESM
   example. Keep registration and assertions visible. Explain that
   [the Node entry point](../../javascript/src/node.ts) reads saved runs.
2. Link the working example from the package guide and document its limits.
   If recurring integration work remains, show the caller code a dedicated
   adapter would remove and leave adoption open.

## Execution log

- 2026-12-30 — The reporter tried validation and execution with a signal
  and runner-owned teardown. Concurrent failure and cancellation remain open.
  This experiment can run with the current development dependencies.

## Outcome

Pending a runnable recipe and assessment.
