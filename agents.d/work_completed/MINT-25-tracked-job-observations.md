# MINT-25 — Make missing and premature async callbacks distinguishable

## Goal

A reporter observing a mint with tracked exercise work should see exercise
finish after that work settles. When exercise throws, teardown must still
begin after settlement and the caller must receive the exercise failure.

## Flow

1. In [AsyncMintsTest](../../libraries/async/src/commonTest/kotlin/com/zegreatrob/testmints/async/AsyncMintsTest.kt),
   start a tracked child and arrange for it to be pending as exercise exits.
2. On success record what `exerciseFinish` sees. On failure record what
   `teardownStart` sees and capture the original exercise failure.
3. Read the observations after the mint completes. A missing callback
   must look different from one that saw settled work.

## Constraints and acceptance evidence

Keep the existing [direct-child snapshot boundary](../../LIFECYCLE_HARDENING_LOG.md#decisions).
Allow different scheduling and waiting implementations. Make each example
catch a missing callback for that path and an early one. Preserve separate
evidence that the job finished and that the failed exercise reached the caller.
Use [the observation guide](../context/TESTING.md#what-distinguishes-absence-timing-and-repetition)
to decide whether a single observation suffices. Avoid sleeps and new public hooks.

## Plan

1. Check neighboring reporter tests. In a temporary local change, suppress
   the event only for the tracked path, then separately move exercise finish
   ahead of settlement. Identify which assertions catch each change.
2. Refactor the two existing examples. Start the observation unset or record
   events in order. Make the pending-work arrangement clear and bound any
   wait. Share only fixture details that leave the two transitions visible.
3. Restore the implementation. Repeat the probes, then run the clean async
   JVM and JS Node suites and [verify](../context/GRADLE.md#verification).

## Execution log

- Source review at 12edc2a. Both “before settled” flags start false, the
  expected value. A skipped call leaves them false. The release coroutine
  may release the job as soon as it starts. The ordinary event-order example
  uses no tracked child. [Setup](../../libraries/async/src/commonMain/kotlin/com/zegreatrob/testmints/async/Setup.kt)
  currently waits before announcing completion.
- In an isolated copy of 12edc2a, ran `:libraries:async:jvmTest --tests
  '*ReporterFeatures*' --rerun`. Suppressing both callbacks for ScopeMint
  left all seven old examples green. Moving the callbacks before the wait
  failed both ordering checks on that run.
- Replaced the competing release coroutine with a lazy child in each
  exercise. Joining starts it. Each reporter records the child's completion
  at its own callback. A list keeps an early call visible even if followed
  by another. The throwing example still checks the exercise failure.
- Repeated the isolated probes. Both modified examples saw an empty list
  for omission and `[false]` for an early callback. Cancelling the scope
  instead of waiting left the job completed but cancelled, which the
  separate cancellation assertions caught. Restored the isolated source.
- Ran `./gradlew :libraries:async:jvmTest --rerun :libraries:async:jsNodeTest --rerun`
  with JDK 21. Both suites executed, with 63 tests apiece including both
  examples and no skips or failures. No incoming card references found.
- Combined JDK 21 `./gradlew check -q --console=plain --no-daemon --max-workers=3 --continue` passed.
  All 63 async tests passed on each of JVM, JS Node, Wasm JS Node,
  macOS ARM64 and iOS Simulator ARM64. Updated the testing guide to
  describe the original false positive without referring to a removed flag.

## Outcome

Both paths now require exactly one observation of completed work and
reject cancellation. The executor and the scope of tracked work are unchanged.
