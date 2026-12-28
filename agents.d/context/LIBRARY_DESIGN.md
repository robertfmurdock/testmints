# Library design

## Start with a caller

Write the test or build script a consumer would want to maintain. Compare
that example before and after the change. Which decisions disappear, which
move to the caller, and which mistakes become impossible? Prefer a default
that makes the ordinary case safe. Add a setting or overload when a concrete
use needs it and a test demonstrates the difference.

A useful abstraction lets callers stop thinking about a recurring problem.
Weigh the cost of maintaining it against the work it saves on every use.
Callers should rarely need to look inside. When they do, use names and
structure that help them recover the model and see who decides what.

Leave room for uses we haven't imagined. Before giving familiar Kotlin
syntax a new meaning or restricting an extension point, try an ordinary
caller’s example. What becomes easier to say? What becomes harder or
impossible? A timer that can measure only one invocation, for example,
can [omit the measurement](../../libraries/standard/src/commonTest/kotlin/com/zegreatrob/testmints/MintTimingsTest.kt)
and still let a wrapper run the test twice.

Give each decision one owner. Resolve competing inputs together, then pass
the result to the code that acts on it. Use Kotlin types to exclude invalid
states after validation. Before repeating a change across modules, look for
a shared rule. Keep genuinely different execution policies separate.

## Lifecycle ownership

Trace the scenario through setup, exercise, verification, teardown and
reporting. For each changed boundary ask the relevant questions.

- When does ownership begin? Distinguish failure before a context is returned
  from failure in additional setup after acquisition.
- Which context is fresh, shared or reused by a merge? Who releases each
  resource, in which order, and what prevents double cleanup?
- If work and cleanup both fail, which failures can the caller inspect?
  Check how they are attributed and whether one can hide another.
- Which coroutine scope owns the work? What must settle before a reporter
  event or teardown, including on cancellation or failure? Identify which
  jobs the implementation actually tracks before promising broader behavior.

Compare [standard](../../libraries/standard/src/commonMain/kotlin/com/zegreatrob/testmints/Setup.kt)
and [async](../../libraries/async/src/commonMain/kotlin/com/zegreatrob/testmints/async/Setup.kt).
Use the same observable example for shared promises and explain intentional
differences. The [lifecycle](../../LIFECYCLE_HARDENING_LOG.md) and
[cleanup](../../CLOSEABLE_CONTEXT_LOG.md) logs give historical rationale.

Compare cleanup order in [standard Kotlin](../../libraries/standard/src/commonTest/kotlin/com/zegreatrob/testmints/CloseableContextTest.kt),
[async Kotlin](../../libraries/async/src/commonTest/kotlin/com/zegreatrob/testmints/async/CloseableContextTest.kt)
and [TypeScript](../../javascript/test/core.test.ts). Each keeps per-test resources
available through verification and explicit teardown. When exercise fails,
standard Kotlin skips explicit teardown and still closes a per-test
`AutoCloseable`. Async Kotlin passes a null result to teardown. TypeScript
passes the setup value to teardown and then releases scoped resources.

## Compatibility and migration

Identify supported consumers before removing or narrowing an API. A repository
search misses external callers. Include types exposed through callbacks,
generic arguments, generated code and Gradle extensions.

- For source compatibility, compile representative existing calls. Check
  named arguments, overload selection, receivers and inferred types where
  the DSL changes.
- For binary compatibility, distinguish recompiling a consumer from running
  a previously compiled one against the replacement. Match the evidence to
  the affected targets and report any unverified claim.
- For a replacement, exercise old and new entry points before deprecating.
  Give the migration, rationale and intended removal window. Supply a working
  Kotlin `ReplaceWith` when the substitution is safe. Plan breaking removals
  for an explicitly agreed major release.
- For changes to artifacts, plugins or supported targets, check the
  [consumer and publication path](GRADLE.md#publication).
