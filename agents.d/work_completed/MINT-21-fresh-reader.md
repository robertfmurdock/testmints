# MINT-21 — Check what a fresh reader learns from a Kotlin suite

## Goal

Try an independent read of a reworked suite and decide when it improves the
[local review](../context/TESTING.md#review-the-final-suite-twice). Give
maintainers a short, repeatable way to surface gaps the author missed.

## Flow

1. Record the author's two-pass findings. Give a reader unfamiliar with the
   change the ordered test names, then the bodies, without the author's answer.
2. Ask what behavior the suite promises, which example is hardest to follow,
   and what plausible mistake could pass. Compare with the author's findings.
3. Reproduce a reported gap or explain which assertion rules it out.

## Constraints and acceptance evidence

Use a real new or revised Kotlin suite. Check what context the reader received.
Avoid the [retired exercise](../../docs/design/testmints-skill/README.md#retired-evaluation-exercises)
and prompts that suggest the repair. Separate a misleading example from
missing behavioral evidence. Verify suspected surviving mistakes with a
reversible fault where practical and rerun after restoration. Record useful
new findings and false positives. One trial cannot establish a universal rule.

## Plan

1. Adapt the questions from testmints-js docs/fresh-reader.md and
   docs/project-philosophy.md. Compare the effort and findings with the
   existing review on the same change.
2. If useful, add a concise prompt and selection criteria to the local testing
   guide. Otherwise record why the existing review suffices. Keep the
   distributed skill and routine review requirements unchanged during the trial.

## Execution log

- Compared the JS guidance at 9708b4b with the Kotlin guide and
  [prior pilot](../work_completed/MINT-15-guidance-pilot.md#outcome).
  Kotlin already treats difficult tests as design feedback and asks authors
  to trace regressions. An independent reader predicting the feature from
  the suite in order adds a distinct check.
- Used the new reporter failure and diagnostics suites. The author identified
  an unobserved console fallback and checked runner output separately.
  A reader with repository instructions and the assignment alone predicted
  each rule from the ordered names before reading the tests and implementation.
  The reader saw no card or author assessment. The double wrapping of a
  reporter was hard to understand. Made the old and new destinations explicit
  and named the redirection in the test.
- Replayed two reader suggestions in a separate checkout using JDK 21.
  Removing teardownFinish left both focused failure suites green. Both
  wider suites failed in willReportTestEventInOrderToReporter. Kept the
  ordered notification evidence there.
- Narrowing the reporter catch to Exception passed all 109 standard and
  async JVM tests. Changed the existing teardownStart reporter to throw
  AssertionError. Both focused suites now recorded verification and close
  with explicit teardown missing. Restoring the guard passed all 109 tests.
- A second fresh reader predicted the revised examples correctly and
  suggested challenging the last-resort output guard. In an isolated JVM
  probe the diagnostic handler failed and rendering the reporter exception
  threw AssertionError. Catching only Exception around the fallback replaced
  the test failure with the rendering error. Restoring the guard preserved
  the original assertion. Left that three-failure fixture out of the
  introductory examples. The risk and probe are recorded here.

## Outcome

Keep the [optional independent read](../context/TESTING.md#when-a-fresh-reader-can-help)
in the repository guide. The reader surfaced a confusing setup and a missed
failure category after the author's own review. Checking two suggested faults
took a separate checkout and multiple focused and full runs. The second
suggestion improved an existing example, while the first would have duplicated
evidence. One such review supports a targeted technique. It does not justify
a mandatory extra pass or changes to the distributed skill.
