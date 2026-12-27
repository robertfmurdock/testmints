# MINT-20 — Inspect and compare saved Gradle runs

## Goal

Inspect a saved run and compare two runs from the command line without
writing a parser or editing test bodies. Keep runner outcomes visible and
refuse misleading deltas for ambiguous, incomplete or failed observations.

## Flow

Record the same JVM tests twice. Move a client connection from setup into
exercise and insert another test. Recover each runner outcome and compare
matched tests. Show that the setup saving moved into exercise while the
original workload stayed the same.

## Constraints and acceptance evidence

Use controlled phase samples for exact deltas and real runner output to
establish identity and verdicts. Match across reordering and distinguish
targets. Flag ambiguous names, retries, failures and missing timings.
Truncate one recording. Its absent tests must remain unknown. A passing
phase stream cannot override a failed runner result. Keep summed work
separate from elapsed time.

## Plan

1. Save phase measurements alongside the Gradle test identities and
   verdicts. Keep collection observational even when a test fails.
2. Inspect and compare real snapshots. Challenge matching, truncation and
   retry handling. Compare adoption cost and maintained code with the recipe.

## Execution log

### Original investigation

Determine whether Kotlin teams can answer a before-and-after performance
question with existing Gradle reports and a small saved-run recipe. Decide
whether a reusable reader or comparison tool earns its maintenance cost.

1. Inspect Gradle test results alongside locally timed mint wrappers. Use
   explicit labels for the experiment and identify what automatic correlation
   would require. No production reporter change is needed to start.
2. Demonstrate a repeatable query over two saved runs. Check whether the
   same identity assumptions hold for a second target. Record limits and
   recommend a recipe, tooling or no further investment.

- Reviewed JMIN-1/2/9/11/13 and the comparison example in testmints-js
  README at 9708b4b. Kotlin MintReporter has no runner identifier or final
  verdict. The JS file and title matching rule needs independent validation
  against Gradle output.
- In a clean copy of 6b15f92, ran the standard JVM and JS Node tests twice
  with a controlled client clock. The client opens the same board in both
  revisions. In the second it connects on demand. Inserted a missing-board
  case before it. Both targets still matched the original test by name.
- Changed the expected title to Wrong. Both runners failed even though the
  phase line was identical to the passing run. The query below returned
  failed on each. Truncating each report to 250 bytes returned unknown.
- In copies of both reports, duplicated a case, inserted a flakyFailure,
  marked a skip, removed the case, and removed, repeated or shortened the
  sample. Checked that each excluded the test from comparison. These edits
  exercise the reader. They do not establish what a retry plugin emits.
- Independent review found that a second output block or a repeated label
  without values could hide ambiguity. Scanned all blocks and split lines
  before checking the label. Replayed both faults and the original checks.

### Initial recommendation

Use a targeted query for one known test. A 700 ms setup saving bought
nothing here. Setup fell from 800 to 100 ms, exercise rose from 20 to
720 ms and the two measured phases still cost 820 ms together. These
are simulated costs. The runner's real duration includes other work,
and the second run even has an extra test.

Gradle already preserves the verdict and suite output in one file. The
output belongs to the whole class. A general reader needs a reliable link
from each sample to a runner attempt, including retries and parameterized
names. Defer a published tool until a consumer can supply that link.

### Repeat the comparison

In an isolated checkout put this test in
`libraries/standard/src/commonTest/kotlin/BoardTest.kt`. The test clock
stands in for a monotonically timed client. Only this test uses the label
`opensBoard` in the class.

```kotlin
package comparison

import com.zegreatrob.testmints.setup
import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.time.Duration.Companion.milliseconds
import kotlin.time.TestTimeSource

class BoardTest {
    private class Client {
        val clock = TestTimeSource()
        val start = clock.markNow()
        private val connected by lazy {
            clock += 700.milliseconds
            mapOf(1 to "Release")
        }
        fun connect() { connected }
        fun open(id: Int): String? {
            clock += 20.milliseconds
            return connected[id]
        }
    }

    @Test
    fun opensBoard() = setup(Client()) {
        connect()
        clock += 100.milliseconds
    } exercise {
        val setupMs = start.elapsedNow().inWholeMilliseconds
        val opening = clock.markNow()
        open(1).also {
            println("PHASE opensBoard $setupMs ${opening.elapsedNow().inWholeMilliseconds}")
        }
    } verify { title ->
        assertEquals("Release", title)
    }
}
```

Run the following with a fresh destination for each snapshot. Change
`before` to `after` for the second run, remove the call to `connect()` in
setup and insert the following test before `opensBoard`.

```kotlin
    @Test
    fun missingBoard() = setup(Client()) exercise {
        open(2)
    } verify { title ->
        assertEquals(null, title)
    }
```

```sh
snapshot=before
./gradlew --rerun-tasks --no-build-cache :libraries:standard:jvmTest --tests 'comparison.*' \
    :libraries:standard:jsNodeTest --tests 'comparison.*' &&
mkdir "$snapshot" &&
cp -R libraries/standard/build/test-results/jvmTest libraries/standard/build/test-results/jsNodeTest "$snapshot/"
```

Confirm both tasks ran and wrote fresh reports. For real timings disable
caching and force execution. Keep retries off. A runner that silently
collapses attempts can hide them from this query. Use the exact class and
case names from each task's XML. Run this Python 3 snippet alongside the
snapshots. Each target should show `(-700, 700)`.

```python
from pathlib import Path
import xml.etree.ElementTree as ET

def read(run, task, owner, name, label):
    try:
        suite = ET.parse(Path(run, task, f"TEST-{owner}.xml")).getroot()
    except (OSError, ET.ParseError):
        return "unknown recording"
    cases = suite.findall("testcase")
    print(run, task, [case.get("name") for case in cases])
    matches = [c for c in cases if (c.get("classname"), c.get("name")) == (owner, name)]
    if not matches:
        return "unknown result"
    if len(matches) != 1:
        return "duplicate or retry"
    case = matches[0]
    if case.find("failure") is not None or case.find("error") is not None:
        return "failed"
    if case.find("skipped") is not None:
        return "skipped"
    if len(case):
        return "retry or unsupported result"
    lines = [line.split() for out in suite.findall("system-out")
             for line in (out.text or "").splitlines()]
    samples = [words[2:] for words in lines if words[:2] == ["PHASE", label]]
    if len(samples) != 1:
        return "missing or repeated timing"
    if len(samples[0]) != 2 or not all(s.isdecimal() for s in samples[0]):
        return "invalid timing"
    return tuple(map(int, samples[0]))

def compare(*key):
    before, after = (read(run, *key) for run in ("before", "after"))
    print(before, after)
    if isinstance(before, tuple) and isinstance(after, tuple):
        print("Change in setup and exercise (ms)", tuple(b - a for a, b in zip(before, after)))

compare("jvmTest", "comparison.BoardTest", "opensBoard()[jvm]", "opensBoard")
compare("jsNodeTest", "jsNodeTest.comparison.BoardTest", "opensBoard[js, node]", "opensBoard")
```

### Delivery

- Reopened after review. A recipe established feasibility but left
  instrumentation and analysis to every consumer. Compare the experience
  with testmints-js at 9708b4b. Measure adoption work and ongoing code
  ownership before recommending maintenance.

- Kept the JS workflow of recording, inspection and comparison. Used
  Gradle test output and result events to join observations to their test
  descriptor, avoiding an XML scraper or a second test registry. Save one
  local file per task execution. Detect truncation with an end count.
  Runners that hide attempts remain outside the observable contract.
- The initial formatter hid one side of an exclusion and lost a new test's
  failure. Check both outcomes. A malformed measurement used to hide later
  results. Preserve the verdict and flag the recording. A numeric JSON
  parser also read 18446744073709551617 as 1. Store nanoseconds as decimal
  strings and reject values outside the nonnegative Long range.
- The original query above takes 39 Python lines plus per-test phase
  instrumentation, matching labels, exact class and target-specific case
  names, and two snapshots of XML. It answers one selected comparison.
  The native path measures the whole task, saves each run automatically,
  then takes two paths to compare. There is still a user decision about
  which runs, filters and environments make a fair comparison.
- Moved a 450 ms delay from preparation into displayName in an isolated
  consumer. Ran jvmTest and jsNodeTest with -PmintTimings before and
  after, then mintInspect and mintCompare. Both ranked the unchanged
  profile test first. JVM setup fell 468 ms and exercise rose 456 ms.
  Node setup fell 458 ms and exercise rose 453 ms. Other tests fluctuated
  by tens of milliseconds. The runs show where the delay went.
- Repeated that change with timing disabled in a separate copy of the
  same profile test. Added one import and wrapped two calls with
  measureTimedValue, printing each duration into the Gradle test report.
  Preparation took 462 ms on JVM and 452 ms on Node before the change.
  The lookup took 454 ms and 451 ms afterward. The other call in each
  run took under 1 ms. Reading those four reports was enough once we
  knew the suspect test and operations. This probe misses work outside
  the calls and needs a value to return before it can print.
- During cleanup, shared the phase parser between live output and saved
  recordings. Checked the unflagged run leaves no files and tied the
  missing-timing assertion to the test that replays a log line.

### Cost of ownership

Counted net physical source lines against 64a87cf, including new files,
comments and blanks. Excluded documentation and cards.

| Maintained in TestMints | Net lines |
| --- | ---: |
| Reporting API and both executors | 108 |
| JVM and JS logging hooks and transport | 87 |
| Gradle recording and task wiring | 136 |
| Saved format, inspection and comparison | 166 |
| Tests including TestKit | 416 |
| Build scripts and version catalogs | 6 |

Consumers share 497 production lines. The
main ongoing risks are keeping the executor boundaries correct, matching
runner output to tests across Gradle and Kotlin upgrades, and reading
older recordings. The line counts describe ownership. They cannot tell
us how often a team will use the feature.

### Verification

- Six comparison tests and six plugin functional tests passed. The
  TestKit consumer ran an unchanged test with logging alone, then used
  timing on JVM and Node with a failing async neighbor. Inspection
  preserved the failure and comparison admitted only the passing mint.
- The first root check found missing Gradle task input annotations
  and a broken minspy JS link during overlapping compilation. Added
  path sensitivity and caching declarations. Relinked with JDK 21 and
  ran `./gradlew :libraries:minspy:compileTestDevelopmentExecutableKotlinJs --rerun :libraries:minspy:jsNodeTest :plugins:mint-logs-plugin:validatePlugins check`.
  The full build passed, including all four minspy Node tests.

## Outcome

Keep [inspection and comparison](../../plugins/mint-logs-plugin/README.md#record-phase-timings)
for teams investigating a whole suite or repeating the investigation.
The plugin finds the affected tests, preserves runner verdicts and
excludes incomplete evidence. A local timer is cheaper for one known
call. Defer a history service, dashboards and retry reconstruction until
a recurring need justifies maintaining them.
