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
3. Leave the default change and removal of the legacy path to
   [MINT-61](../work/MINT-61-deferred-13-runner-cancellation.md).

## Execution log

- 2026-12-30 — RoB agreed with distinguishing runner and application
  cancellation and proposed a staged migration. The precise API, late
  cancellation cutoff and release schedule remain open.
- The [Vitest timeout fixture](../../javascript/test/fixtures/cancellation.case.ts)
  reproduced an export and verification after a real timeout. The plugin
  now passes the executor option through Vitest's project context. With
  reporting disabled only the map log remained. With reporting enabled
  the saved attempt failed, skipped exercise and verify, and retained
  the native timeout. The fixture waits for cleanup in an after hook.
- [Shared examples](../../javascript/test/cancellation.test.ts) distinguish
  application cancellation from runner cancellation and exercise delays
  in reporting and native steps. Removing the pre-entry guard initially
  went undetected because the callback still stayed idle. The example
  now checks which phases were announced. A fresh reader found that
  ignoring late cancellation unless cleanup failed still passed. Confirmed
  the fault, then caught it with a successful verification and cleanup
  whose attempt must fail. A final reader traced the examples without
  finding further issues.
- A disposable Node consumer of the 12.9.0 candidate cancelled after
  loading the chart. The old helper still exported. The migrated helper
  skipped export and verification. Each closed its page before the
  browser and Node retained the cancellation. Strict TypeScript and
  Vitest passed with ordinary, explicit and configured mints plus old
  and migrated executor calls in the same packed consumer.
- JDK 21 Gradle checks passed with `:javascript:check check -q` (198
  JavaScript tests) and `:javascript:verifyRelease -Pversion=12.9.0`
  (isolated core, Vitest and Playwright consumers). No publication.

## Outcome

The [migration guide](../../javascript/README.md#respect-runner-cancellation)
deprecates continuing after runner cancellation. Existing calls retain
their behavior. Opted-in attempts await active callbacks and cleanup,
skip unstarted ordinary phases and honor cancellation until the executor
finalizes the verdict before emitting attempt.end. The original callback
failure takes precedence and cleanup failures remain inspectable.
Playwright still lacks a cooperative runner signal.
