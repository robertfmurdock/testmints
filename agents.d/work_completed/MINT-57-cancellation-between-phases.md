# MINT-57 — Decide what can start after cancellation

## Goal

A suite owner can tell whether a cancelled attempt can still submit an
export and who releases the page it already opened.

## Flow

Pause setup after acquiring a page. Abort the attempt, then let setup
return normally. Observe whether export starts, what the runner learns
and when the page closes. Compare an ordinary mint and a configured one.

## Constraints and acceptance evidence

- Use controlled promises. Distinguish cancellation before entry, during
  preparation and after an action starts. A request to stop cannot settle
  work that ignores it. Preserve cleanup and inspect both errors when
  cancellation coincides with a failed release.
- Exercise the decision in [core](../../javascript/src/core.ts). Check
  actual runner signal delivery and teardown only where the runner owns
  them. Playwright hard termination can prevent cleanup.
- Identify callers relying on today's behavior before changing which
  callbacks run or which error wins. Leave incompatible changes for review.

## Plan

1. Compare the examples with [template cancellation](../../javascript/test/template-lifecycle.test.ts)
   and the [Node experiment](../work_completed/MINT-54-node-test.md).
2. Recommend a shared rule or explain where differences are useful.
   [MINT-30](../work/MINT-30-owned-tasks.md) separately considers work already
   started by concurrent children. Neither investigation requires the other.

## Execution log

- 2026-12-30 — Template preparation checks the signal at several points.
  The ordinary executor passes it to callbacks. The Node after hook protects
  the shared browser when the runner begins cleanup before execution settles.
- Held setup after page acquisition in disposable executor probes. Aborting
  did not close the page while setup was pending. After setup returned,
  both ordinary and configured scenarios exported, verified, tore down
  and closed once. The attempt passed. Aborting during exercise also let
  verify start once exercise fulfilled. If only close failed, the caller
  saw just that failure.
  If the active callback rejected, its error preceded the close error.
- With an already aborted signal, ordinary setup ran and template setup
  rejected. Aborting during shared preparation let preparation settle
  but prevented the waiting attempt's setup, consistent with the
  [credential example](../../javascript/test/template-lifecycle.test.ts).
- Used a disposable Vitest 5.1.2 test whose setup returned on its real
  timeout signal. Vitest reported the timeout while the mint exported
  and fulfilled. Checking the signal before export prevented the write
  and rejected with the timeout. An afterAll hook awaited the mint to
  observe cleanup. A killed worker cannot offer that guarantee.
- Tried a temporary guard in executePhase. It blocked export and kept
  the abort reason ahead of a release failure, but recorded a failed
  exercise for an action that never ran. It also couldn't prevent a
  successful return after cancellation during verify. A caller that
  caught an upload cancellation and returned the saved draft “Misty Isle”
  could verify the draft today. The guard prevented that verification.
- Kept a [map example](../../javascript/test/cancellation.test.ts) for
  the caller's decision inside an active exercise. Without the check the
  trace included export and verify. An initial synchronous abort hid a
  missing await, so the simulated map now finishes asynchronously.
  Removing await or replacing the exercise signal exposed an unwanted
  export. Reusing the aborted signal for release lost the close. Dropping
  or reversing the errors failed the error checks. Ran `npm run check`
  with the example in an isolated checkout. Lint, types and all 186 tests
  passed.
- Linked the example from the [package guide](../../javascript/README.md#local-phase-artifacts-with-vitest).
  A fresh reader could trace the guard, skipped export and cleanup failure
  without opening a helper.

## Outcome

Recommend the [proposed cancellation rule](../../javascript/docs/testmints-typescript.md#cancellation-and-timeouts-require-honest-boundaries)
in core. Once cancellation is observed, skip unstarted ordinary phases.
Await a running callback. Keep its rejection if it fails, otherwise use
the abort reason before any cleanup errors. Run teardown if setup returned
and release every scoped page with a fresh cleanup signal.
Leave shared preparation available to other attempts.

Defer the change for compatibility review. A caller can currently handle
an abort as data and verify a fallback, or do useful work in a later
callback. Suppressing that callback and changing the recorded outcome
would be observable. Decide how a late abort during verification affects
the attempt before changing reporting. Meanwhile check the signal before
an irreversible action, even if a future executor guards phase entry.
