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
  [MINT-30](../work/MINT-30-owned-tasks.md) covers sibling tasks within one exercise.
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

- 2026-12-30 — Packed the local build and installed it in a temporary
  project with only playwright 1.66.0. Ran the [chart](../../javascript/examples/node-test/charts.mjs)
  with Node 22.13.0, 24.24.0 and 26.15.1. Both cases passed. On Node 24
  `--test-name-pattern=export` selected only the mint. Replacing the
  ampersand with “and” showed the assertion in verify, the expected
  pattern and the actual SVG. Omitting the returned promise let Node
  report success before a late browser rejection failed the process.
  A broad edit initially broke syntax in the disposable copy. Narrowed
  it to the final return and checked syntax before repeating the probe.
- In a second copy, held one page open until the other export rejected
  and its release closed the page and threw. The sibling then read its
  own page successfully. Recorded one close per page, then browser close
  and disconnect. The spec reporter showed both original errors in order.
  Node 22 TAP showed only the aggregate message.
- Aborting a test during exercise activated the same signal in the mint.
  On Node 24, removing the wait in the after hook let browser close start
  before page release finished. With the wait, release finished first
  across all three runtimes. Node 22 counted a cancellation, 24 and 26 a
  failure. A simultaneous release failure produced a failed teardown
  diagnostic while Node reported the abort. Normal passes and assertion
  failures reached the hook with an unaborted signal.
- Review replaced an empty-chart assertion that would pass without any
  chart. Positioned the label inside the viewport. A skipped case still
  printed TAP “ok” but reduced the pass count to one. The [consumer test](../../javascript/test/node-test.test.ts)
  checks both results and the export's phase diagnostics. Cancellation
  and forced faults were disposable probes, outside that smoke test.
- Biome and `npm run typecheck` passed. The focused Vitest run of
  node-test, ranking and compare passed 51 tests across three files.
- `./gradlew :javascript:check check -q --no-daemon` passed with JDK 21.
  All 185 JavaScript tests ran. The filtered command selected only the
  export and printed four passing phases. Rechecked the final tarball
  with `:javascript:verifyRelease -Pversion=12.8.5 --no-daemon`.

## Outcome

Keep the [local recipe](../../javascript/examples/node-test/README.md).
Node owns discovery, assertions and the shared browser. The helper returns
execution, waits for cooperative cleanup on abort and optionally reports
phases. An adapter could supply durable attempt identities, join native
outcomes and write inspectable runs. This example needs none of those.
