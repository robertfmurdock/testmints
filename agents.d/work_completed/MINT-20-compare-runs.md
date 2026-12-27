# MINT-20 — Tell a faster setup from work moved into exercise

## Goal

Determine whether Kotlin teams can answer a before-and-after performance
question with existing Gradle reports and a small saved-run recipe. Decide
whether a reusable reader or comparison tool earns its maintenance cost.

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

1. Inspect Gradle test results alongside locally timed mint wrappers. Use
   explicit labels for the experiment and identify what automatic correlation
   would require. No production reporter change is needed to start.
2. Demonstrate a repeatable query over two saved runs. Check whether the
   same identity assumptions hold for a second target. Record limits and
   recommend a recipe, tooling or no further investment.

## Execution log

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

## Outcome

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
