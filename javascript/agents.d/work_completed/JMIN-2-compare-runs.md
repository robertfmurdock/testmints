# JMIN-2 — Compare phase costs across two saved runs

[Issue #58](https://github.com/robertfmurdock/testmints-js/issues/58)

## Kind

Investigation

## Goal

Let a maintainer tell whether setup became cheaper for the same workload.

## Flow

A maintainer removes a wait from setup. In a second scenario the same wait moves into exercise. Use [JMIN-1](JMIN-1-read-run.md) in a local script to show workload differences first, then rank comparable attempts by setup change with before, after, signed delta and adjacent phase costs.

## Constraints and acceptance evidence

- Document the matching key and retry policy. Surface added, removed, ambiguous, retried, skipped, incomplete and outcome-changing cases. Duplicate titles alone cannot establish a match.
- Use one scenario that removes setup work and one that moves it to exercise. Only the first saves total work.
- Demonstrate two overlapping tests that each get slower while elapsed time falls. Report summed work separately and leave elapsed time unknown without reliable boundaries.
- Include a [dashboard comparison](https://github.com/robertfmurdock/ze-great-dashboard/blob/main/docs/testmints-case-study.md) example with medians, ranges and a zero baseline. Leave budgets to callers.

## Plan

1. Build deterministic paired artifacts with known changes.
2. Run an ordinary TypeScript script against saved runs. Publish the recipe and record whether any matching or reporting problem warrants a library change. The script alone can satisfy the use case.

## Execution log

- 2026-12-23 — Added the [comparison example](../../examples/compare.mts), an ordinary script
  over `readRun`, and published the matching and retry policy in the
  [README](../../README.md#did-setup-get-cheaper). One script handles a pair of runs or several
  per side. No library source changed.
- Decision: the script answers the question, so comparison stays in caller code. Matching needs
  a full title, including the file, that appears once in every run. Retried tests are listed
  and never ranked. Elapsed time stays unknown because recordings leave out runner startup and
  hooks.
- Reporting gap in Vitest recordings: runner results omit the file that attempt titles include,
  so a newly skipped test looked like a removal and an addition. The script recovers the title
  through the test ID. Vitest IDs are positional, so recovery fails if a test was also inserted
  above it. The ranking is unaffected. Recording the file on runner results would fix this and
  remove the workaround. Titles also omit the Vitest project, so runs of different projects can
  be paired. Confirmed both with real recordings and documented the project limit.
- The [comparison tests](../../test/compare.test.ts) compile the script against the packed
  library. Vitest supplies the identities and outcomes. Fixed durations and timestamps make the
  timing changes exact. Examples about IDs, outcomes and missing tests check only how tests
  are classified.
- Reversed twelve temporary faults after checking the failing assertions. Ranking by total put
  the wrong test first. Pairing by title or ID alone, ignoring a changed ID, skipping title
  recovery, using a retry's last attempt, ignoring outcomes and accepting an untimed test each
  changed the classification. Calling a missing test absent marked it removed after an
  interruption. A mean replaced the median, a truthiness check lost the zero baseline, and
  summed work was presented as elapsed time.
- Checked Playwright by hand with real recordings, inserting a test above the others for the
  second run. Its ID stayed the same, the inserted test was listed as added and the flaky test
  as retried. The automated comparison examples use Vitest only.
- Test review — reading the suite in order led to smaller examples that list their own tests
  and durations, with separate cases for a zero baseline, an inserted test and shared titles.
  The shared-title example swaps a quick and a slow test. Outcomes in the script are typed.
- A second review found two mistakes that passed every example. Summed work could include tests
  that were not compared, and a test missing from one of several runs could be called added or
  removed. Replacing a cheap test with an expensive one now shows that a 20 ms saving would
  become a 180 ms slowdown. Another example leaves a test out of one run on each side.
- Ran sixteen temporary faults against the final examples: the earlier twelve, the two above
  (missing tests tried on each side) and elapsed time taken from attempt timestamps. Each
  failed the example that explains it. Restored the script.
- Third review — edge cases should be as readable as the mainstream examples. The suite now
  moves from everyday questions to unusual ones. Each example carries its deciding facts from
  setup into verification and reads typed results. Recording mechanics moved to a
  [helper](../../test/comparison.ts).
- Recorded the comparison suite with Testmints. Setup took 92% of phase time, partly because
  most examples recorded their runs one after another. Recording them in parallel took summed
  setup from 7.2 s to 4.1 s in one local run of each version. The examples also changed between
  those runs, so this is not a controlled comparison. Repeated the sixteen faults afterwards.
- Final naming pass — the test names now state the ranking rule, why elapsed time stays unknown
  and what happens to a missing test. The first example shows the command-line flags. The
  overlap example names both waits in code. Repeated the sixteen faults, all caught.
- Matching rule revised — earlier entries describe a rule that also required the same test ID,
  and an example that listed a test as not compared once another was inserted above it. That
  example would have failed if Vitest made its IDs stable, which we would welcome. The ID adds
  only a position to what the title already says. The example now shows that inserting a test
  leaves the one below it comparable. The ranking no longer includes IDs.
- Replaced the changed-ID fault with one that requires matching IDs. All sixteen were caught.
- Fresh reader review — a subagent given only the test names misread three of them, then found
  the overlap example hardest to follow. Clarified the names and named the two overlap runs. A
  second reader who had seen none of this described all ten rules correctly from the new names.
- Fresh body review — a third reader saw that one name made elapsed time sound unknown only when
  tests overlap, and that the reason given for a retried test was unclear. It also suspected that
  summed work could include tests that were listed but not compared. A temporary fault confirmed
  that every example still passed. The repeated-run example now catches it. Corrected the name
  and the script’s wording, then repeated the affected faults.
- Second body review — a fourth reader also saw the script and proposed four mistakes. All passed
  every example. Verify or teardown could show another phase’s time. Totals could leave out
  teardown. A test that was retried or failed only in the before runs could be ranked as a saving.
  An incomplete run could be listed without its ID. Strengthened three examples and replaced the
  setup-only zero baseline with one that covers every phase. Ran all 23 faults collected so far,
  trying the reviewed ones on both sides or phases, and each was caught.
- Third body review — a fifth reader was also asked for bugs. A test that failed every attempt was
  labelled retried, which hid that it was broken. Reproduced it with a real recording, watched the
  outcome example fail, and fixed the script. Two more mistakes passed every example: counting a
  phase lost from a damaged recording as zero, and reporting incomplete runs only on the after
  side. Added an example that catches both. The reader’s top mistake was already caught.
- Fourth body review — the first with sample answers in the prompt. It returned three items, and
  all were accurate. Ranking by percentage saved passed every example, so the ranking example now
  separates percentage from milliseconds. It independently found the skipped-and-inserted title
  problem recorded above, which was reproduced again. That still needs the file recorded on Vitest
  runner results. With several runs, summing each test’s change also passed. Either total is
  defensible and nobody is known to rely on the difference, so no example fixes that choice.
- Made the title limit visible. A skipped test with another inserted above it is now reported as
  `cannot match file` instead of removed and added. The example fails on the earlier script and
  leaves that wording out of its assertions, so [JMIN-11](JMIN-11-vitest-result-file.md)
  can remove the limit without breaking it. Four faults in the new code were caught.
- Limits: the script always reports elapsed time as unknown, so that assertion only guards
  against presenting another number as elapsed time. At about 200 lines, mostly for matching
  and classification, the script is long for an example. Comparison stays in the script.
- Ran the script directly on Node 22.18.0 and 26 against fresh recordings.
- `npm run build`, `npm run check` (85 tests) and `git diff --check` passed.
