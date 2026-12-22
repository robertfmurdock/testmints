# MINT-0 — Close the per-test context when teardown throws

Illustrative card based on [automatic cleanup](../../CLOSEABLE_CONTEXT_LOG.md).
Use a fresh ID from the [checklist](WORK_CHECKLIST.md).

## Goal

A standard mint must release its per-test resource exactly once even if
explicit teardown fails. The caller must still see the teardown failure.

## Flow

1. Return a fresh AutoCloseable from setup. Each close increments a counter.
2. Let exercise and verify succeed, then throw a known error in teardown.
3. Capture the failure and check its message and the close count.

## Constraints and acceptance evidence

Keep template-owned resources under template ownership. In CloseableContextTest,
`whenExplicitTeardownThrowsItStillClosesContext` should fail if cleanup is
skipped or repeated. A second exception type would exercise the same path.
See [test naming and selection](../../AGENTS.md#test-naming).

## Plan

1. Demonstrate that putting close after teardown leaves the count at zero.
2. Protect cleanup against teardown failure and run the standard JVM suite.

## Execution log

- Reproduced the leak with a throwing teardown. Chose a counter because a
  boolean would also pass if cleanup ran twice.
- Ran `./gradlew :libraries:standard:jvmTest`. The failure message matched
  and the counter was one.

## Outcome

A throwing teardown now leaves the per-test context closed and its error
visible to the caller. Shared context ownership is unchanged.
