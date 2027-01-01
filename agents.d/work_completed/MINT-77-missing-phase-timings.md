# MINT-77 — Name missing phase timings in Mint Logs comparisons

## Goal

A developer comparing two saved runs can see which phase timings are
missing without opening each recording separately.

## Flow

Compare a complete test with a run that recorded setup and exercise
only. Read the outcome and `missing verify, cleanup` on the affected
side of the comparison. Keep the test out of the timing rankings.

## Constraints and acceptance evidence

Use the saved phase order. A zero duration is a measurement. Preserve
existing explanations for wholly untimed and ambiguous results, complete
comparisons and the recording format. Missing timing data alone cannot
tell us whether a phase ran.

## Plan

1. Demonstrate the lost detail in a comparison and check the other callers.
2. Report missing phases and verify the plugin and integrated build.

## Execution log

- 2027-01-01 — Opened after seeing partial results summarized as
  `missing timings` in Mint Logs.
- The [comparison](../../plugins/mint-logs-plugin/src/main/kotlin/com/zegreatrob/testmints/logs/Runs.kt)
  used the same fallback for partial and wholly absent data. Existing
  examples checked partial data in inspection and absent data in comparison.
  Confirmed the new comparison failed on the generic message. Kept the
  change in the summary shared by both sides of the report.
- The first independent review scored [RunsTest](../../plugins/mint-logs-plugin/src/test/kotlin/com/zegreatrob/testmints/logs/RunsTest.kt)
  9/10 for readability and 8/10 for teaching. A failed baseline could
  explain exclusion on its own. Switching to passing tests with different
  gaps caught two faults that previously survived, ignoring missing setup
  and checking only verification for completeness.
- The second reader scored 9/10 on both measures. Added a complete pair
  alongside the partial pairs to show that it still ranks. Both clearing
  prior rankings and omitting exercise from the list of missing phases
  failed that example in temporary copies. All eight real examples passed.
- The final reader scored 9/10 on each measure. The overflow example
  checks a separate failed row, so it only establishes that damage does
  not hide another test's failure. Kept that scope. Ran the real
  `mintCompare` task on saved JSONL files, including a passing result
  missing only cleanup and a failed result missing only verification.
  Both retained their outcomes. The multiple-mints explanation survived
  and only the fully timed pair ranked.
- Reverified the saved 12.9.2 baseline, including 474 signed Central
  payloads and the corresponding Portal files. A local preview selected
  extra runtime publications because the working tree had empty native
  source directories in its source JARs. Repeated the preview from a
  clean export of `2b0539e2` with the plugin diff applied. For candidate
  12.9.3 only Mint Logs implementation, marker and BOM advanced. The
  other 104 coordinates retained their versions. Nothing was published.
- JDK 21 `./gradlew --no-daemon --max-workers=2 check` passed. All
  eight Mint Logs comparison and recording tests and six functional
  tests executed successfully, along with plugin consumer, metadata
  and selection checks. Unchanged JavaScript checks were up to date.

## Outcome

`mintCompare` names missing phases on the affected side of a comparison.
Complete pairs in the same run still rank. No recording migration is
needed. Live publication verification remains with
[MINT-75](../work/MINT-75-selective-libraries.md#outcome).
