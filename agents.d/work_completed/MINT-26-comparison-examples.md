# MINT-26 — Show how setup savings differ from total savings

## Goal

Readers following the [Mint Logs guide](../../plugins/mint-logs-plugin/README.md)
should see why the first row can have the biggest setup saving even when
another test saved more time overall.

## Flow

1. Keep the example where Boards / open moves 700 ms from setup to exercise
   and saves nothing in the sum.
2. Give a second test a smaller setup saving that it keeps. For example,
   move setup from 800 to 600 ms and leave exercise unchanged.
3. Ask [compareRuns](../../plugins/mint-logs-plugin/src/main/kotlin/com/zegreatrob/testmints/logs/Runs.kt)
   to compare the runs. Show why the zero-total-saving row comes first.

## Constraints and acceptance evidence

The [existing example](../../plugins/mint-logs-plugin/src/test/kotlin/com/zegreatrob/testmints/logs/RunsTest.kt)
also demonstrates reordered inputs, an added failed test with the same
display name in another suite and a one-nanosecond change. Preserve that
evidence where readers can see why each detail matters. Keep related rows
together when their relative order is the point. Keep the real report as
the caller sees it. Avoid pinning unrelated columns or spacing.

## Plan

1. Temporarily sort comparable rows by summed change. Check whether the
   current suite detects it. Also try leaving the rows in input order.
2. Refactor the examples so the expected order follows from setup savings
   alone. Choose names and input order that would expose accidental sorting
   by name or position. Keep matching and precision legible, moving those
   checks to their own example if that helps. Preserve the README link.
3. Show the ranking assertion fails for the wrong sort and that changes
   to wording outside the fields under test can pass. Restore all probes,
   run `:plugins:mint-logs-plugin:test` and follow
   [verification](../context/GRADLE.md#verification).

## Execution log

- At 12edc2a, `movingWorkFromSetupToExerciseShowsNoSavingInTheSum`
  compares open (setup −700 ms, sum 0) with save (setup +1 ns, sum +1 ns).
  Sorting by setup, sum or alphabetical name gives the same order.
  Production currently sorts by setup, as documented. The
  [original investigation](../work_completed/MINT-20-compare-runs.md)
  explains why the 700 ms example matters.
- With the original six tests, sorting by sum passed. Leaving the rows in
  input order already failed. Kept that distinction in the new example.
- Put edit first in both inputs and gave it a 200 ms net saving. Open moves
  700 ms into exercise. Named durations show the transfer in milliseconds.
  A second example moves open past save and a new failed Profiles / open,
  keeping the one-nanosecond change visible on Boards / open alone.
- On JDK 21, ran `./gradlew :plugins:mint-logs-plugin:test --rerun` for
  each temporary change. Sorting by sum, input order or name each put
  edit first and failed only the ranking check. Pairing by position showed
  +400 ms and truncating to microseconds showed +0 ms. Each failed only
  the matching example, which expects +0.000001 ms. Rewording the heading
  passed. Restored Runs.kt and confirmed all seven tests ran and passed.
- Combined JDK 21 `./gradlew check -q --console=plain --no-daemon --max-workers=3 --continue` passed.
  The reports include both revised examples among seven passing unit
  tests and six passing functional tests for the plugin.

## Outcome

The linked examples distinguish setup savings from total savings and
preserve suite identity and nanosecond precision. The comparison policy
and README link are unchanged.
