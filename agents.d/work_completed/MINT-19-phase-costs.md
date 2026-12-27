# MINT-19 — Time existing mints with one suite setting

## Goal

Enable phase timings on existing standard and async tests without editing
any test body. Show setup, exercise, verify and cleanup costs on JVM and
JS Node while preserving runner outcomes and ordinary logging defaults.

## Flow

Run a suite with standard, async and ordinary tests. Enable timing once
in Gradle. Read each result with its own measurements, including eager
construction, tracked work and cleanup. Keep the following local probe
for questions the runner cannot answer.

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

1. Bind observation to one mint and report from JUnit and Mocha. Exercise
   error paths and overlapping users without serializing inputs or results.
2. Run unchanged consumer tests with reporting off and on. Inspect the
   recorded phases and compare adoption and upkeep with the manual recipe.

## Execution log

### Original investigation

Determine the smallest opt-in reporting support a Kotlin suite needs to
distinguish slow setup, exercise, verification and cleanup. Deliver a working
example that explains the cost of reusing a client.

1. Try existing reporter callbacks and caller wrappers in standard and async
   mints. Compare the observed boundaries with actual work on JVM and JS.
2. Show a per-invocation summary and a phase counter. Document which facts
   require runner cooperation. Recommend compatible reporting changes only
   where the example shows a gap. No saved-run tooling is required.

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

### Initial recommendation

Use a reporter per invocation, a wrapper for setup start and a mark inside
the shared initializer. No event interface change is needed for callers who
own those boundaries. Cleanup spans several operations, so time individual
releases at their owner. A general adapter still needs a runner identity,
an authoritative verdict and a way to distinguish a skipped phase from
missing telemetry. The guide states the concurrency and failure limits.

### Delivery

- Reopened after review. A recipe established feasibility but left
  instrumentation and analysis to every consumer. Compare the experience
  with testmints-js at 9708b4b. Measure adoption work and ongoing code
  ownership before recommending maintenance.

- The JS plugin at 9708b4b
  needs no per-test registration. Used the existing Mint Logs hooks for
  JUnit Jupiter and Mocha. Capture the test entry mark before eager context
  construction. Bind a sink before async dispatch. Time the intervals in
  the two executors without changing ordinary MintReporter signatures.
- The first controlled-clock tests found no samples on either executor.
  Moving cleanup past explicit teardown changed verify and cleanup from
  40 and 81 ns to 45 and 76 ns. Moving verification before tracked work
  settled moved 3 ns out of exercise on both JVM and JS. Repeated wrapper
  bodies originally produced one misleading measurement. Discard it.
- On JVM, reading the worker's own queue lost the calling test's sample.
  Starting the clock at sink creation missed 10 of 12 ms spent in setup.
  On Node the test ends before Mocha afterEach, so emit during the mint
  and invalidate the owner afterward. Test output without a newline
  initially swallowed the timing line. Start on a fresh line and use a
  configuration-specific marker to distinguish unrelated log output.
- One change to a consumer build applies the plugin. For existing plugin
  users the only change is `-PmintTimings`. Compare with the original
  [local recipe](../../docs/phase-costs.md). Its 43-line helper requires
  per-visit construction, a template wrapper and listener lifetime management.
  A caller counting requests still needs that operation-specific knowledge.
  A caller asking where a suite spends its time can leave test code alone.
- Ran a clean five-test consumer on JVM and JS Node with the flag off,
  on, and on again after changing the implementation. Hashes of all
  three test files matched. Each target reported four timed tests and
  one plain test. The second recording reused the configuration cache.
- The first unflagged JVM run failed before any test body ran. The
  existing functional fixture supplies a logging backend, masking a
  missing SLF4J API dependency. Added the API to mint-logs without
  choosing a provider. Rechecked the bare consumer and added an unflagged
  JVM run to the [functional test](../../plugins/mint-logs-plugin/src/functionalTest/kotlin/com/zegreatrob/testmints/logs/plugin/PluginFunctionalTest.kt).
- Forced two concurrent Jupiter tests through a barrier using the same
  async template. Both counted one shared login and each recorded a
  result. Replaced the recording directory with a file. Gradle warned
  about the write and the two tests still passed.

### Verification

- The seven executor timing cases passed on JVM, Node, Wasm JS Node,
  macOS arm64 and the iOS simulator. The JUnit adapter cases passed.
  Recording support remains limited to JVM and Node.
- The first root check found missing Gradle task input annotations
  and a broken minspy JS link during overlapping compilation. Added
  path sensitivity and caching declarations. Relinked with JDK 21 and
  ran `./gradlew :libraries:minspy:compileTestDevelopmentExecutableKotlinJs --rerun :libraries:minspy:jsNodeTest :plugins:mint-logs-plugin:validatePlugins check`.
  The full build passed, including all four minspy Node tests.

## Outcome

Keep [opt-in phase timing](../../plugins/mint-logs-plugin/README.md#record-phase-timings)
for existing JVM and JS Node suites. One flag covers standard and async
tests with the default reporter. The runtime and runner adapters add
195 net production lines before Gradle integration. Keep resource counts
local because phase durations cannot establish how many times a shared
operation ran.
