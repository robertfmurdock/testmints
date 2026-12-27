# MINT-16 — Keep reporter errors from hiding mint failures

## Goal

A caller enabling logging can still trust the test verdict and cleanup.
Make a broken reporter visible separately, even on a passing mint.

## Flow

1. Fail verification with a recognizable assertion. Let the reporter throw
   from teardownFinish. Inspect the failure delivered to the caller.
2. Throw from teardownStart instead. Record explicit teardown and context
   close, then repeat with successful verification.

## Constraints and acceptance evidence

Check the original assertion and any cleanup failure survive, both cleanup
counts are one and the reporter diagnostic identifies its callback. A pass
must stay green. Dropping every reporting error would satisfy the verdict
checks alone. Exercise a failing diagnostic destination too.

Preserve intentional standard and async phase differences, cancellation
and existing reporter compatibility. Decide how callers receive diagnostics
without recursing through the failing reporter. Check the
[lifecycle decisions](../../LIFECYCLE_HARDENING_LOG.md#decisions).

## Plan

1. Reproduce masking and skipped teardown in both JVM suites. Trace all
   callbacks, including ones that could prevent verification from running.
2. Choose and document one failure policy, then apply it across both paths.
   Verify a real runner verdict and follow [target checks](../context/GRADLE.md#verification).

## Execution log

- Compared testmints-js JMIN-12/13 at 9708b4b with standard and async
  Setup.kt. Both invoke teardownFinish before propagating collected failures
  and teardownStart before protecting the teardown body. This is a source
  finding. Existing phase ordering evidence cannot detect a throwing observer.
- JDK 21, both JVM suites with `--tests '*ReporterFailureTest' --continue`.
  Before the fix, the teardownStart case recorded close alone. The
  teardownFinish case produced IllegalStateException in place of the
  compound verification and teardown failure. Both assertions failed
  in both modules.
- Guarded all six synchronous callbacks in the report module. Both Setup
  constructors use the same policy without changing their parameters or
  the reporter interface. The no-op reporter stays allocation free. Supply
  an explicit handler to redirect diagnostics locally. A later explicit
  handler replaces it, while automatic isolation preserves it.
- Isolate throws from the callback alone, including a cancellation exception
  thrown by the reporter. The guard never runs user phases or changes job
  state. No recovery guarantee applies to process or runtime failure.
- Ran `./gradlew :libraries:standard:jvmTest :libraries:async:jvmTest`.
  Both executed successfully. JVM XML includes the original "log unavailable"
  with teardownStart and teardownFinish on both paths and verifyStart when
  the custom destination failed. Checked `git diff --check`.
- Author review before independent reading. The names progress from one
  cleanup on success through retained verification and teardown failures,
  then callback attribution and a broken diagnostic destination. Moved
  the subject calls into exercise so the failing phases are visible.
  The full sequence catches missing or repeated cleanup. Comparing the
  exception map catches a lost secondary failure. The weakest example is
  the broken destination. It proves the attempted write and the assertion
  reaching the caller. Dropping console fallback would survive the automated
  examples, so inspect runner output separately without redirecting global
  streams.
- [Independent review](MINT-21-fresh-reader.md#outcome) exposed a narrower
  catch that survived both JVM suites. Used AssertionError at teardown start
  in both variants. The redirection test now shows who owned the previous
  handler and checks that only its replacement receives the diagnostics.
- In an isolated consumer, threw in verifyStart and teardownFinish and
  deliberately failed verification with a missing receipt. The JVM and
  JS Node XML showed each standard and async failure as the original
  assertion and both reporting failures on standard output. No context or
  result was logged by the guard. Exception messages themselves can contain
  application data.
- The sandbox blocked the Kotlin Native distribution lock and Chrome.
  Reusing the existing daemon repeated those failures. A fresh JDK 21
  process ran `./gradlew check --no-daemon --max-workers=3 --continue`
  successfully. Verified 48 standard and 61 async tests on each of JVM,
  JS Node, Wasm Node, macOS ARM64 and iOS Simulator ARM64. Each report
  includes all new examples with no skips or failures. All five logging
  plugin functional tests passed. Cross-compilation alone gives no runtime
  evidence on Linux or Windows.

## Outcome

A broken reporter no longer decides the verdict or prevents cleanup.
Both dispatchers apply one guard to the existing callbacks. By default
the diagnostic goes to standard output. Callers can supply a handler
with `isolatingFailures`. Code that previously failed tests by throwing
inside a reporter should assert in verify instead. Existing reporter
signatures remain intact. No published binary compatibility test was run.
