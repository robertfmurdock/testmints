# MINT-36 — Connect the two examples of a disappearing setup wait

## Goal

A suite owner can use the same reasoning in Gradle and Vitest to decide
whether a faster setup saved any work.

## Flow

Start from either [Gradle phase timings](../../plugins/mint-logs-plugin/README.md)
or [Vitest saved runs](../../javascript/README.md). Find the example where
setup shrinks by 700 ms. Read across to exercise before declaring victory.

## Constraints and acceptance evidence

Both guides already use the same shift. Make the connection discoverable
from each guide. The reader should predict zero net change in phase time
and explain why elapsed suite time remains unknown. Preserve each tool's
matching rules and file format. A Kotlin/JS Gradle run still uses the
Gradle path.

## Plan

1. Connect the existing examples with a short explanation of why the
   same phase names used to read a test also help diagnose it.
2. Check the numbers against [RunsTest](../../plugins/mint-logs-plugin/src/test/kotlin/com/zegreatrob/testmints/logs/RunsTest.kt)
   and the [comparison suite](../../javascript/test/compare.test.ts).
   The Vitest test adds 900 ms to exercise,
   so its 700 ms setup saving hides a 200 ms regression. Distinguish that
   case from the guide's unchanged total. Walk both routes through an
   ambiguous match.
   Keep commands local to their guides.

## Execution log

- 2026-12-28 — Opened from [MINT-33](../work_completed/MINT-33-shared-philosophy.md).
- 2026-12-28 — Matched the board rows to RunsTest and the formatting in
  Runs.kt. The assertions distinguish an unchanged sum for open from
  a 200 ms saving for edit. Replaced the duplicate board numbers in the
  package guide with the build status comparison from compare.test.ts,
  which checks the 200 ms increase in total phase time.
- Traced duplicate identities through both comparisons. Gradle labels
  repeated suite and display names within a task ambiguous. The Node
  script puts duplicate full titles in `workload.notCompared`. Both
  suites check exclusion from the ranking. Neither sum measures elapsed
  suite time when tests overlap.
- Checked the two rendered rows against the input deltas, the Vitest
  arithmetic, five links including both anchors against the checkout,
  and `git diff --check`. This was a documentation review. No runner
  or timing code changed. The incoming reference report and filename
  search found only MINT-33.

## Outcome

The [board comparison](../../plugins/mint-logs-plugin/README.md#where-did-the-wait-go)
shows when setup savings disappear. The [Vitest guide](../../javascript/README.md#did-setup-get-cheaper)
shows when they hide a regression. Each points to the other and keeps
its own commands, matching rules and output format.
