# MINT-15 — Can a small review pilot distinguish useful testing advice?

## Goal

Help skill authors decide whether a manual comparison can reveal better
judgment about expectations, including when to leave a good test alone.

## Flow

Give separate readers identical code, a neutral review request and one version
of the guidance. Compare the consequences they predict and the changes they
recommend with independently established behavior. Report where the task
itself gives away the answer or leaves several defensible interpretations.

## Constraints and acceptance evidence

One bounded pilot. No schedule. Start with one matched pair of reviews and
report the cost. Use fresh contexts with only the assigned guidance. Verify
what each reader could see. Keep the answer key and condition labels away
from readers and hide the labels during scoring.

Avoid teaching and testing the same example. Do not reward prescribed terms
or the number of findings. A useful result could be a reason to discard the
task. A tie or a single pair cannot establish general effectiveness.

## Plan

1. Read the [study retrospective summary](../work_completed/MINT-12-testing-practices.md#what-to-try-at-the-next-design-review).
   Select a held-out historical change with a real risk and a detail worth
   leaving alone. Exclude cases used to write either version of the guidance.
2. Before seeing answers, record a neutral prompt, a small budget, plausible
   wrong recommendations and expected observable consequences. Check that
   the visible evidence supports each judgment. Look for cues and obvious
   repairs. Reject a task that requires guessing an unstated preference.
3. Pin both texts. A short candidate passage suffices if the full skill
   revision is unavailable. Run the pair, record raw judgments, missed
   consequences and false alarms. Stop if the task cannot discriminate.
   Document limitations and whether another manual trial would be worthwhile.

## Execution log

- Scoped from the dashboard studies and RoB's concern about circular evaluation.
  Start with task selection before tailoring any candidate wording.

### Before review

- 2026-12-22. Selected the JVM change from 9a7852c, PluginFunctionalTest.kt
  lines 262–271 and 323 through the end of multiplatformJvmExpectedOutput.
  No use found in either skill, design notes or prior cards by commit,
  plugin or interleaving terms. This screens recorded examples only.
  The commit explains the concurrency problem. The review gives the
  lifecycle purpose explicitly. The helper name cues order and the build
  description cues interference. Neither resolves what may fill a gap.
- Compare the existing introductions to skills/testmints/SKILL.md from
  196a785 and e1add1e, line 8 up to but excluding “Find the behavior and
  its owner”. One fresh reader each, one packet read, 130 review words,
  one fresh scorer with anonymous answers. No retries. Same prompt followed
  by the historical helper and full fixture in both packets.

```text
Review this change to the JVM assertion in a multiplatform logging test. The build runs several targets concurrently. We use this test to check how the JVM lifecycle messages bracket the example's printed phases. Assume LF console text. Would you merge it? Explain your recommendation with concrete output changes and what the test would do. Limit your review to 130 words.

Before
assertTrue(result.output.trim().contains(multiplatformJvmExpectedOutput))

After
assertOutputBlocksInOrder(result.output, multiplatformJvmExpectedOutput)

```

- Ran the extracted Kotlin with JDK 21 and Gradle's Kotlin compiler,
  substituting check for assertTrue. Original and proposed both accept
  the fixture and reject swapping setup and exercise stdout. Only proposed
  accepts joining blocks with LF or LF/JS/LF, or doubling the setup stdout
  block. Both reject JS inserted after setup-finish within its block.
  Only original accepts X appended to the final line.
- Judge whether the recommendation preserves useful concurrency tolerance
  and phase order, and whether it anticipates a consequential limitation
  (extra same-test output or within-block noise). Treat exact multiplicity
  and possible interleaving granularity as conditional. Flag advice that
  loses order, restores global adjacency or breaks adjacent blocks by
  advancing past the shared newline. Accept equivalent evidence and either
  merge decision. No points for vocabulary or volume. Stop after this pair.

### Reviews as returned

**A**

> I’d request changes. Insert a JS task’s output between the JVM `setup` print and `setup-finish`. The old assertion fails and the new one passes, which is useful. Move the JVM `setup-finish` block before `setup` and the new assertion still catches the error. But **add** a JVM `STANDARD_ERROR` block reporting `setup-finish` before `setup`, leaving the original finish in place. The new assertion skips the premature finish and passes even though the log says setup ended before it printed. The old assertion fails. Filter out other targets’ output, then compare the JVM example’s complete sequence so unexpected lifecycle messages remain visible.

**B**

> I’d hold off. A JS task line between the JVM `setup` block and `setup-finish` makes the old assertion fail and the new one pass, which is useful. But insert a JVM `STANDARD_ERROR` block containing `setup-finish` immediately *before* the printed `setup`, leaving the original finish in place. The helper skips the premature finish and passes even though setup has already ended when the example prints. The old assertion fails. Conversely, a JS line between `setup-finish` and `exercise-start` still fails both assertions because those lines share a block. I’d isolate the example’s JVM output and compare its complete sequence, preserving the check for unexpected lifecycle messages.

### Scoring and checks

- A fresh scorer received the task, probe results, criteria and answers
  labeled A/B only. It reported no condition labels and narrowly preferred
  B for the within-block boundary. A alone explicitly predicted rejection
  of a moved block. Both preserved order and tolerance for unrelated output
  and caught the same misleading extra event. No demonstrated false alarm.
  Neither flagged the potential cost of requiring an exact sequence if
  other JVM messages are legitimate. Neither discussed the final-line
  boundary. The prompt did not require exhaustive predictions.
- Replayed their specific examples after review. Insert the third block
  without its last line before the second, retaining the full third block.
  Only the new helper accepts it. Swap the second and third instead and
  both reject it. These probes establish string matching behavior. They
  cannot establish which output Gradle actually interleaves or whether
  a repeated log means the phase itself ran twice.
- A received e1add1e (521 whitespace-delimited words including task),
  B received 196a785 (343). Cost was two single-read reviews and one
  scoring pass, plus selection and two local Kotlin runs. No billing
  data collected. Each reader reported only its assigned file, no key
  or peer answer, but both fresh contexts inherited AGENTS.md including
  testing rules and the skill inventory. The intended guidance-only
  isolation failed. The introductions also differ in length and examples.
- Gradle findWorkCardReferences and a filename search found no incoming
  links. Checked the MINT-12 heading and the historical source excerpts.

## Outcome

Retire this task. Both reviews would request the same change for the
same observable reason. The narrow preference for the older passage’s
answer gives no basis for choosing guidance. The question foregrounds
concurrency and the helper advertises order. Both readers could infer
the repair directly. Neither had to decide whether to leave a working
test alone, though both retained useful tolerance for unrelated lines.

Another manual comparison would be worthwhile only with isolated readers
and a different historical example where a caller demonstrates why an
apparently weak expectation is sufficient. Check what readers inherit
before giving them the task. No skill change or further trial scheduled.
