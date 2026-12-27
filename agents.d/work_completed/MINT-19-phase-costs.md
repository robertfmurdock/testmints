# MINT-19 — Show where a mint spends its time

## Goal

Determine the smallest opt-in reporting support a Kotlin suite needs to
distinguish slow setup, exercise, verification and cleanup. Deliver a working
example that explains the cost of reusing a client.

## Flow

Time two tests using one cached sign-in. Hold the first sign-in at a
controlled barrier. Show one preparation and each caller's own setup time.
Count requests during exercise with a local observer and inspect the result
after cleanup, including a run where exercise throws.

## Constraints and acceptance evidence

Use a controlled clock for exact durations and independent counts for actual
sign-ins and requests. Counting a preparation per user must fail. Distinguish
waiting from reuse where observable. Keep close time visible and avoid adding
overlapping costs to claim elapsed time. Mark missing boundaries unknown.
Check isolation with overlapping async mints, including tracked jobs, and
detach observers even on failure. Keep context and result values private.

## Plan

1. Try existing reporter callbacks and caller wrappers in standard and async
   mints. Compare the observed boundaries with actual work on JVM and JS.
2. Show a per-invocation summary and a phase counter. Document which facts
   require runner cooperation. Recommend compatible reporting changes only
   where the example shows a gap. No saved-run tooling is required.

## Execution log

- Compared testmints-js JMIN-3/4/5/10 at 9708b4b with
  [MintReporter](../../libraries/report/src/commonMain/kotlin/com/zegreatrob/testmints/report/MintReporter.kt).
  StructuredLoggingTestMintsReporter emits setup finish at exercise start.
  There is no setup start callback. Standard exercise failure can skip
  exerciseFinish while async reports it after waiting for tracked work.
- Ran filtered async module JVM and JS Node suites in a separate checkout
  with a standard and async consumer, TestTimeSource clocks and explicit
  coroutine barriers. Held sign-in until a second setup had started. Timed
  one 10 ms preparation inside beforeAll. The three setup intervals were
  13, 9 and 3 ms including a 3 ms request each. The barrier establishes
  overlapping setup intervals. It cannot count internal Deferred waiters.
- Counted actual sends separately from the observer. The async visits
  sent 4, 3 and 4 requests. Exercise accounted for 2, 1 and 2. The middle
  exercise failed and skipped verify. Each cleanup included 3 ms of
  teardown and 4 ms of close. Checked each listener was removed. A standard
  exercise failure left the end unknown.
- Independent review found the standard failure probe lent a closeable to
  two owners and the counter could stay live into cleanup. Used an outer
  holder, checked exactly one close and simulated a notification during
  close. With no exercise finish the final count is unknown.
- Moved exerciseFinish before tracked jobs finished in an isolated copy.
  The first edit also skipped the event for ordinary contexts. Restricted
  the fault to timing alone. Both targets still reported [1, 1, 1] instead
  of [2, 1, 2]. Restored production. All four examples per target passed,
  including the [two-visit recipe](../../docs/phase-costs.md). The final
  JVM rerun reused the earlier green result.

## Outcome

Use a reporter per invocation, a wrapper for setup start and a mark inside
the shared initializer. No event interface change is needed for callers who
own those boundaries. Cleanup spans several operations, so time individual
releases at their owner. A general adapter still needs a runner identity,
an authoritative verdict and a way to distinguish a skipped phase from
missing telemetry. The guide states the concurrency and failure limits.
