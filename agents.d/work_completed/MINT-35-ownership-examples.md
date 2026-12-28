# MINT-35 — Show who cleans up when setup fails in either language

## Goal

A test author moving between libraries can tell when TestMints takes
responsibility for a resource and what survives a failed setup.

## Flow

Trace [Kotlin's additional setup failure](../../libraries/standard/src/commonTest/kotlin/com/zegreatrob/testmints/CloseableContextTest.kt)
and [JavaScript's interrupted import](../../javascript/test/core.test.ts).
Stop just before each throw. Predict what gets released and which error
the caller receives, then follow the assertions.

## Constraints and acceptance evidence

The Kotlin example checks failure identity and one close after the context
was supplied. It says nothing about an object the provider never returned.
The JavaScript call list requires rollback before disconnect and excludes
explicit teardown. Explain how registered releases can run without a
completed setup. Keep shared fixtures and runner interruption outside
these claims.

## Plan

1. Add a short paired reading of these tests reachable from both cleanup
   discussions. Link the executable evidence and identify the ownership
   point in each language.
2. Check the predictions against [standard setup](../../libraries/standard/src/commonMain/kotlin/com/zegreatrob/testmints/Setup.kt)
   and the [executor](../../javascript/src/core.ts). Show which assertion
   catches a missing release. Avoid duplicating suites for symmetry.

## Execution log

- 2026-12-28 — Opened from [MINT-33](../work_completed/MINT-33-shared-philosophy.md).
- Traced the Kotlin provider assignment and `finally` block. Moving cleanup
  past the failing setup would leave `closeCount` at zero. In JavaScript,
  releases register on acquisition and unwind in reverse order even when
  setup returns no input for teardown. A missing rollback, a disconnect
  first or an unexpected teardown would change the asserted call list.
  Both tests check error identity when cleanup succeeds.
- Checked the two report examples, the README links and cleanup anchor
  against the checkout. Ran `git diff --check` on both READMEs. The
  Gradle reference report and filename search found only MINT-33, whose
  links move together with the other investigation results.

## Outcome

The [cleanup section](../../README.md#automatic-context-cleanup) pairs
the two executable examples. The [package README](../../javascript/README.md)
links there directly from its report examples, keeping the explanation
in one place. Documentation only.
