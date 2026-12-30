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
   [MINT-30](MINT-30-owned-tasks.md) separately considers work already
   started by concurrent children. Neither investigation requires the other.

## Execution log

- 2026-12-30 — Template preparation checks the signal at several points.
  The ordinary executor passes it to callbacks. The Node after hook protects
  the shared browser when the runner begins cleanup before execution settles.

## Outcome

Pending a decision on cancellation between phases.
