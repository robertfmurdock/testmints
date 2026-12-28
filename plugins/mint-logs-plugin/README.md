# Mint Logs Plugin

Apply `com.zegreatrob.testmints.logs.mint-logs` to the Gradle project that
owns your tests. It logs phase changes through JUnit Jupiter on JVM and
Mocha on JS. To see where time goes across a suite, [record phase timings](#record-phase-timings).

## Follow a test through its phases

In [the plugin's example test](src/functionalTest/resources/Test.kt), the
exercise prints a message and returns `Unit`. Here is the handoff to
verification from the [Node output checked by the functional tests](src/functionalTest/kotlin/com/zegreatrob/testmints/logs/plugin/PluginFunctionalTest.kt).

```text
[info] INFO: [testmints] exercise-start {step=exercise, state=start}
exercise
[info] INFO: [testmints] exercise-finish {step=exercise, state=finish}
[info] INFO: [testmints] verify-start {step=verify, state=start, payload=kotlin.Unit}
verify
```

The plugin uses [kotlin-logging](https://github.com/oshai/kotlin-logging).
On JVM, configure an SLF4J provider to see the log messages.

## Record phase timings

Use the plugin and TestMints libraries from the same build containing this
feature. The timing option is new in this checkout.
For JVM tests, use JUnit Jupiter and enable `useJUnitPlatform()`. For Kotlin/JS,
use the Node target with Mocha.

Run existing tests with one extra flag. Use `test` for Kotlin/JVM, or
`jvmTest` and `jsNodeTest` for Kotlin Multiplatform.

```sh
./gradlew jvmTest -PmintTimings
```

The task executes again even if the previous results are up to date. Look
for `TestMints saved` and the path under the project's `build/testmints/`.
Keep the first file somewhere safe before running `clean`. Run the same
task after the change. Substitute the printed paths below.

```sh
./gradlew -q mintInspect --run=build/testmints/jvmTest-123.jsonl
./gradlew -q mintCompare --before=build/testmints/jvmTest-123.jsonl --after=build/testmints/jvmTest-456.jsonl
```

Inspection shows what Gradle reported for each test, including failures
and tests with no timings. Comparison lists workload changes and exclusions
first, then ranks comparable tests by setup saving, largest first.

### Where did the wait go?

Use the phase names to trace a change in the report back to the test.
Which board operation saved time in this
[Gradle comparison test](src/test/kotlin/com/zegreatrob/testmints/logs/RunsTest.kt)?

```text
Boards / open | setup -700 ms | exercise +700 ms | verify 0 ms | cleanup 0 ms | sum 0 ms
Boards / edit | setup -200 ms | exercise 0 ms | verify 0 ms | cleanup 0 ms | sum -200 ms
```

Only `edit` saved time. In `open`, exercise took every
millisecond that setup saved. Check whether the action now waits for
something setup used to prepare. The [Vitest example](../../javascript/README.md#did-setup-get-cheaper)
shows how a faster setup can even hide a slowdown.

### What the numbers mean

- Setup starts in the JUnit before-test-execution hook or Mocha's root
  before-each hook. It includes eager context construction, async dispatch,
  template preparation and waiting. JUnit's own `@BeforeEach` runs earlier.
- Exercise includes the tracked jobs TestMints waits for. Cleanup includes
  explicit teardown when applicable, automatic close and template unwinding.
  See [standard](../../libraries/standard/src/commonTest/kotlin/com/zegreatrob/testmints/MintTimingsTest.kt)
  and [async](../../libraries/async/src/commonTest/kotlin/com/zegreatrob/testmints/async/MintTimingsTest.kt)
  for the actual boundary tests. A missing boundary is unknown, never zero.
- Compare the same task in the same project with the same filters. Matching
  uses task path, class and Gradle display name. Renaming a test changes
  its identity. Only unique passing results with all four phases in both
  complete recordings get deltas. Repeated identities, including visible
  retries, are ambiguous. Disable retries if the runner hides attempts.
- The sum is time in one test's phases. Overlapping tests can wait on the
  same work. Time the Gradle invocation separately for elapsed build time.
  Repeat measurements before drawing conclusions about performance.

### Limits and data

Use one top-level mint per runner test with the default reporter. Plain tests,
custom reporters and work launched outside the runner thread can lack
timings. Multiple samples for one result are excluded. For individual
operations and shared resource counts, use [local observations](../../docs/phase-costs.md).
Browser and Native runners do not support this recording mode.

Timing mode replaces the usual payload logs on supported tasks. It sends
phase durations via test stdout and saves test identifiers, outcomes,
durations and recording diagnostics locally. Names can contain application
data. Gradle reports can retain the timing lines and anything your tests
print. Without the flag the plugin keeps its usual phase logging, which
can include exercise results.

A failed test can still produce a recording. Inspection describes that run
without rerunning tests. A failed write warns without changing the verdict.
If Gradle stops before the suite ends, there may be no new file. A truncated
recording can show partial results but cannot establish which tests disappeared.
