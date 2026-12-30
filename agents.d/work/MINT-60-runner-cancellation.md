# MINT-60 — Let suites opt into respecting runner cancellation

## Goal

Let a suite adopt the next major release's cancellation behavior while
keeping existing calls working through the current major. Give the
[executor](../../javascript/src/core.ts) one policy for every runner
that supplies a signal.

## Flow

A map maker cancels a save. The application recovers a draft and the
test verifies its contents. Give the application its own controller.
The runner's signal stays live.

Now let the runner cancel the attempt while setup opens the map. Wait
for setup to settle. If it returned a page, run teardown and release
the page without starting export or verification. The caller should
see why the attempt stopped.

## Constraints and acceptance evidence

- Compare unchanged and opted-in calls against the same controlled
  cancellation. Preserve existing template preparation checks in the
  default path. See the [observed differences](../work_completed/MINT-57-cancellation-between-phases.md).
- Check cancellation before starting ordinary callbacks, including after
  asynchronous reporting or runner hooks. Report a skipped action honestly.
  Do not turn an abort during verification into a passing attempt. Define
  when the outcome becomes final and test cancellation during cleanup.
- Await a running callback. Preserve its rejection if it fails, otherwise
  retain the abort reason. Keep cleanup failures inspectable in order.
  Give cleanup a fresh signal. Protect shared preparation for other attempts.
  A signal cannot stop detached work or guarantee cleanup after worker death.
- Keep feature examples in core. Demonstrate signal delivery and opt-in
  wiring through Vitest with reporting disabled and the [Node recipe](../../javascript/examples/node-test/README.md).
  Check saved attempts and native failures with reporting enabled.
  Playwright's hard timeout supplies no cooperative signal.
- Compile existing and migrated callers against the packed package.
  Show how plain and configured tests can migrate together without global
  mutable state, an extra runner dependency or enabling a reporter.

## Plan

1. Try a positive opt-in on execution options and a suite-level way to
   select it. Compare real calls before choosing names or adding exports.
2. In a minor release, ship the opt-in and document continuation after
   runner cancellation as deprecated. Give a migration example using a
   separate application signal. Keep ordinary calls free of deprecation
   warnings. Exercise both paths before announcing the change.
3. In the next major, make runner cancellation the default, remove the
   legacy path and retire its deprecation notice. Keep the positive opt-in
   accepted so migrated suites can upgrade without another edit.

## Execution log

- 2026-12-30 — RoB agreed with distinguishing runner and application
  cancellation and proposed a staged migration. The precise API, late
  cancellation cutoff and release schedule remain open.

## Outcome

Pending implementation and compatibility evidence.
