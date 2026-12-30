# Testing TestMints

Use the [shared skill](../../skills/testmints/SKILL.md#make-the-phases-tell-the-story)
for scenario design and [local rules](../../AGENTS.md#test-naming) for naming
and case selection.
[JavaScript conventions](../../javascript/docs/project-philosophy.md)
cover runner registration and compiler fixtures.

## What a test makes permanent

- What would someone learn from reading this example?
- What desirable behavior could we lose without this evidence?

Imagine a change we'd welcome. Would the test fight it? An early Vitest
example recorded that inserting a test broke comparisons for the test
below it. Better identifiers would have broken that example. In the
[comparison suite](../../javascript/test/compare.test.ts), look for
“inserting a test above another one”. The new test appears as added and
the old one still shows its setup saving. Matching by position would
lose that saving. Improving the identifiers is now safe.

Ask the same question about a limitation. Would we miss the limitation,
or the honest answer we give callers while it exists? Reporting elapsed
time as unknown protects readers from an unsupported claim.

## Start with the failure

1. Sketch the decisive starting condition, the caller's action and the
   observable result before building a fixture. Choose the smallest boundary
   that still owns the promise. Keep an integration check when the interaction
   itself matters, such as a runner receiving an async failure.
2. For a defect or new behavior, run a focused example against the old behavior
   first. Read the failure. A missing symbol can demonstrate an API gap but
   cannot establish that the behavioral assertion works. Get to that assertion
   where practical, then make the smallest change that satisfies the example.
   For new or changed behavior, demonstrate that a plausible mistake fails
   the intended assertion. Try a reversible fault when practical. If you
   cannot exercise the real boundary, report the gap and the nearest evidence.
3. Refactor both sides while green. If the test is hard to arrange or
   observe, [look for the decision](#treat-hard-to-write-tests-as-design-feedback)
   before adding a helper.
4. For a passing characterization or a test-only change, trace a realistic
   mistake to the assertion that catches it. If in doubt, try a small reversible
   fault locally, confirm the failure reason, restore the code and rerun.
   Explain any limit on what the example establishes.

### Treat hard-to-write tests as design feedback

Which subsystem owns the decision? Give a reporter a pending result to
show what it records. Run Vitest to show that the plugin installs the
reporter alongside the user's own. If every result variation requires
a plugin configuration, consider [separating the decision from the wiring](../../javascript/docs/rob-log.md#2026-12-25--subsystem-design-and-testability).
Keep the integration example that proves the wiring works.

### Shared behavior and runner integration

If we added another testing environment, which examples would we have
to write again, and why?

Keep as much behavior as possible in shared code. If each adapter
makes the same decision, move that decision to a common owner and write
the feature examples there. A shared suite can run on every supported target.

For example, the [executor tests](../../javascript/test/core.test.ts) show
that a failed download skips verification and still releases the session.
What could break while those tests stay green? Playwright could lose the
failure on its native step. Keep [that example](../../javascript/test/playwright.test.ts)
in Playwright. Before repeating a scenario for another target, name the
mistake only that integration could reveal.

## Choose an observation that survives the mistake

Use the parts of TestMints we've already established to test the next part.
Writing real tests with them gives us continuing evidence about how they
work together. Revisit that trust when a change could also affect the
mechanism we rely on to detect it.

### Can the assertion still run?

In [TestMintsTest](../../libraries/standard/src/commonTest/kotlin/com/zegreatrob/testmints/TestMintsTest.kt),
`whenExerciseReturnsNullItStillRunsVerify` runs the entire subject mint in
the outer exercise. The inner exercise returns null. Its verification sets a
flag. The outer exercise returns Unit, so its verification still checks the
flag if a bug suppresses verification only for null results.

An assertion inside the inner verification alone would vanish with the bug.
If the suspected failure suppresses *every* verification, check what the runner
reports for a deliberately failing mint. Keep that probe out of the passing
suite unless a harness can assert on the runner's result.

### What distinguishes absence, timing and repetition?

In
[AsyncMintsTest](../../libraries/async/src/commonTest/kotlin/com/zegreatrob/testmints/async/AsyncMintsTest.kt),
`exerciseFinishWaitsForTrackedExerciseJobs` asks when a reporter can announce
that exercise is over. Changing how the dispatcher waits is fine if the
tracked work still settles first. Accepting an early `exerciseFinish()` would
let reporters announce completion while that work is still running.

Keep the job and reporter in the same run. Separate checks that the job
eventually settled and the reporter eventually fired would pass in either
order. Record what the reporter saw inside the callback. A flag that starts
false and stays false when the callback runs on time would also pass if the
callback never ran. Choose the observation according to the promise.

| Promise | Evidence | Mistake it catches |
| --- | --- | --- |
| Verification runs | A flag starts false and only verification sets it | Verification skipped |
| An event occurs after settlement | Record settlement inside the callback, starting with an unset observation, and expect true | Missing or premature event when only one can occur |
| Exactly one event follows settlement | Collect every observation through completion and expect `listOf(true)` | An early event hidden by a later correct one |
| No event occurs | Observe through the point after which the event is impossible | A late event arriving after a premature assertion |

Arrange for work to be pending at the relevant boundary. Use a controlled
scheduler or an explicit signal to make the wrong order observable. A timeout
bounds a wait. Elapsed time alone rarely proves an ordering claim. Return the
async result to the runner and check that failures reach it. Investigate an
intermittent failure before relaxing a constraint or introducing retries.

### Which observations belong together?

In [CloseableContextTest](../../libraries/standard/src/commonTest/kotlin/com/zegreatrob/testmints/CloseableContextTest.kt),
throwing teardown creates two obligations in one call. The caller sees the
failure and the context closes exactly once. Check both. A count distinguishes
skipped cleanup from duplicate cleanup. Match the failure at the promised
level of detail. A message alone cannot establish exception identity.

Additional setup throwing is a different case because it changes which
phases have run. A second exception class going through identical handling
usually adds no evidence. For shared behavior compare standard and async
paths, including any intentional differences in [ownership](LIBRARY_DESIGN.md#lifecycle-ownership).

## Review the final suite twice

### The bar is 9 out of 10

Every TestMints suite should earn at least 9 out of 10 from a reader
on **each** of two questions. How easy is it to read? How clearly does
it teach the feature? Aim for 10 on both. Existing tests can fall short,
so matching a neighboring example tells us little.

Name the weakest example, what a newcomer could misunderstand and what
would make it clearer. Fix it or explain why it stays. An author's own
score cannot establish that the suite meets the bar. If asked for a
score, lead with the gaps. If none stand out, take another look.

### Read for clarity and check the evidence

- **As a reader**, read the names alone, then the suite in order without
  the card. Start with the smallest complete example and build toward
  options and failures. Even a tricky case should reveal what matters.
  Can you recover the decisive input, action and outcome without opening
  a helper? Expose any missing detail in the call or move it back into
  the scenario. Prefer names and structure to comments
  describing mechanics. Save comments for a trade-off or external behavior
  the code cannot explain.
- **As a maintainer**, identify a plausible regression and follow it to a
  failing assertion. Could another condition produce the same result? Could
  expected and actual values share the same faulty calculation? Strengthen
  the existing example first when it already claims that behavior.

Include callers of changed helpers. Repeat the affected review after fixes
and [verify the final change](GRADLE.md#verification).

### When a fresh reader can help

For a new or reworked suite, ask a [fresh reader](fresh-reader.md) to
review it after your own two passes. In the [reporter trial](../work_completed/MINT-21-fresh-reader.md#outcome),
the wider suite already caught a missing notification. A narrower catch
survived both JVM suites. Changing what one reporter threw made the
lost teardown visible without another test.
