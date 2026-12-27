# MINT-17 — Release resources when setup fails before returning

## Goal

Determine how a Kotlin caller can safely acquire several resources before
a setup context exists. Decide whether a documented idiom suffices or
TestMints should offer per-invocation registration.

## Flow

Open a workspace, then a client inside it. Fail sign-in before returning
the context. Observe client close followed by workspace deletion. On success,
use both through verification and explicit teardown, then observe release.

## Constraints and acceptance evidence

Record every release in order. Make client close fail and check that workspace
cleanup still runs and both failures remain inspectable. An acquisition that
never returns owes no release. On success, guard against double close from
combining registration with [context cleanup](../../CLOSEABLE_CONTEXT_LOG.md).
Exclude borrowed and cached values. Check async cancellation during sign-in
with an explicit signal. State what suspending cleanup can guarantee.

## Plan

1. Run standard and async examples using existing wrappers, Kotlin resource
   management and additional setup after returning an owning context.
2. Compare the caller code and failure evidence. Prototype registration only
   for an unmet need. Record a runnable recipe and recommendation, including
   any compatibility or target limits.

## Execution log

- testmints-js JMIN-3 measures resources registered by scope.using in
  src/core.ts at 9708b4b. Kotlin protects a returned context, leaving earlier
  acquisitions to the caller. The [prior review](../../LIFECYCLE_HARDENING_LOG.md#decisions)
  deferred a public API pending this ownership decision.
- Ran `./gradlew :libraries:async:jvmJar :libraries:standard:jvmJar :libraries:report:jvmJar`
  with JDK 21. Used copies of those JARs in an isolated JVM consumer with
  Kotlin 2.5.0 and coroutines 1.11.0. Ran `./gradlew -p build/mint17 --offline
  test --rerun` for the probes. The temporary project is outside the deliverable.
- Reproduced the leak in the [runnable example](../../docs/partial-setup.md#try-a-rejected-sign-in).
  Signing in inside the provider produced only sign-in and workspace deletion.
  Returning the client first restored client close between those events.
  Even when close threw, both errors reached the caller. If creating the
  client itself threw, the workspace alone needed release.
- Checked both standard and async mints with additional setup and nested
  `use`. On success each recorded exercise, verification and teardown with
  both resources still open, then one client close and one workspace deletion.
  On rejected sign-in with failing close, both approaches retained both
  errors. The async wrapper probe initially looked only at the top exception.
  Found the suppressed close failure on its cause instead.
- Suspended sign-in and signalled its actual job to a second coroutine.
  Cancelling that job preserved cancellation and released both resources
  in order with either approach. An early probe called the wrong receiver's
  sign-in and timed out without signalling. Renamed the suspending operation
  and checked the cancellation message and complete sequence.
- Added a suspending lease return to workspace teardown. Removing
  `NonCancellable` lost the lease return between client close and workspace
  deletion. Restored the bounded block and reran. All 17 JVM examples and
  probes passed, including the copied documentation test, the draft examples
  with local fixtures and the cancellation checks.

## Outcome

Recommend [returning each resource before the next fallible step](../../docs/partial-setup.md).
When callers need a fully authenticated context, a custom wrapper can nest
`use` around the test instead. Neither case warrants a new registration API.
Keep cached and borrowed values under their original owner.

This evidence covers sequential acquisition on the JVM. It says nothing
about simultaneous acquisition, JS or Native exception reporting, or whether
a runner timeout cancels the underlying mint job. Suspending cleanup depends
on cooperative operations and an opportunity to unwind.
