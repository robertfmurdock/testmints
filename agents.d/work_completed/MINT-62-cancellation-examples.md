# MINT-62 — Make the cancellation examples easier to follow

## Goal

A reader can see who cancelled what, which work ran, and which error the
caller received without tracing repeated executor scaffolding.

## Flow

Read the map export and recovered draft examples in order, then follow
a real Vitest timeout with and without reporting.

## Constraints and acceptance evidence

Preserve the opt-in boundary, the order of actions and error identity.
Check the [MINT-60 findings](../work_completed/MINT-60-runner-cancellation.md)
against reversible faults. Keep runner-specific evidence at the adapter.

## Plan

Simplify repeated setup and assertions. Compare the examples before and
after, run the focused suites, review the weakest case and verify the result.

## Execution log

- 2026-12-30 — The cancellation tests repeatedly capture execution and
  unpack the same failures. Several tables infer the expected result
  from other expected data. Keep production behavior unchanged.
- A fresh reader rated the Vitest suite 8/10 for teaching. Its title could
  suggest cancellation interrupts a running export. Both exports were
  waiting on setup. Name the boundary and contrast the same timeout
  without the policy. That case caught an adapter that always opted in.
  Enabling reporting only for that case also failed the directory check.
- In an isolated copy a disconnected exercise signal passed the draft
  table until the exercise checked its own signal. Removing the pre-entry
  or step guard, ignoring late cancellation, overwriting a rejected check
  and changing the executor default each failed the intended example.
  Dropping the adapter option failed both opted-in timeout examples.
- A new reader rated each suite 9/10 for readability and 9/10 for teaching.
  The recovered draft asks readers to follow which controller owns the
  save. Keep the comparison together because the exercise shows exactly
  which signal changed. In the default case the executor can pass even as
  Vitest fails. The exit status and the action log show both verdicts.
- The focused cancellation suites and JDK 21 Gradle `:javascript:check`
  passed after revision.

## Outcome

The [shared examples](../../javascript/test/cancellation.test.ts) show
which work runs and which failure wins. The [Vitest examples](../../javascript/test/vitest-cancellation.test.ts)
contrast the same timeout with and without the opt-in. No runtime changes.
