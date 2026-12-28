# MINT-47 — Find reporting rules that can be tested closer to their owner

## Goal

Help a contributor see which reporting behavior broke without repeatedly starting a runner to vary one input.

## Flow

Follow a recorded failure or incomplete attempt from the runner through saved data to the reader. Compare the Kotlin and TypeScript boundaries. Identify the repeated setup and what only a real runner can demonstrate.

## Constraints and acceptance evidence

Keep native registration, verdicts, retry identity, cleanup and file compatibility visible where they matter. A fabricated report cannot prove a producer emits it. Retain every distinct assertion and show a realistic fault still fails. Respect the [suite review standard](../context/TESTING.md#review-the-final-suite-twice).

## Plan

Use the [comparison review](MINT-41-comparison-boundary.md) and current runner reports to choose one promising variation. Try a simpler design if justified, compare focused checks and report the decision to [MINT-45](MINT-45-linux-verification.md).

## Execution log

- 2026-12-28 — Inspect remaining repetitions. Leave the already reviewed worker retry alone unless new evidence changes the decision.
- Kotlin [RunsTest](../../plugins/mint-logs-plugin/src/test/kotlin/com/zegreatrob/testmints/logs/RunsTest.kt)
  already compares in-memory runs and writes files when persistence matters.
  The JavaScript reader needs real files. Seven [reader examples](../../javascript/test/read-run.test.ts)
  and three [inspector examples](../../javascript/test/reporting.test.ts)
  each started the same passing Vitest fixture. The variations begin after
  the run ends. Keep separate launches for actual retries, reporter
  selection, hook failures and assertion diagnostics.
- Gave each suite its own [member report](../../javascript/test/saved-runs.ts).
  TestMints owns shared disposal through Vitest afterAll and copies the
  files to a fresh attempt directory before setup. The source recording
  never reaches a scenario. All stream edits, reader calls and assertions
  stay visible. The weakest example was the earlier failure followed by
  a pass. Preparing it previously required finding a verification event
  even though only the runner stream matters. It now reads that stream
  directly.
- Ran `npm test -- test/read-run.test.ts test/reporting.test.ts --reporter=verbose`
  on Node 24.16.0 and npm 11.19.1. All 26 passed in 7.69, 6.61 and 5.33s
  before and 3.87, 3.33 and 3.36s after. One-minute host load at the
  starts ranged from 5–17 before and 77–84 after. A temporary process
  probe counted six launches of reporting.case.ts after the change,
  including four separate reporter and inspection exercises.
- Returning the original directory instead of copying exposed the unfinished
  retry in two later examples expecting one attempt. The unsupported event
  example also encountered the preceding truncated stream. Restored the
  copy and ran both files with `--sequence.shuffle.tests --sequence.seed=42`.
  All 26 passed, including retained verdicts and missing-phase diagnostics.
  Typechecking and Biome passed after restoring the fixture.

- A fresh reader traced private copies and found no lost assertions.
  The existing truncation examples leave behavior after a malformed
  interior line open. That question predates the setup change.

## Outcome

Keep the isolated copies. Ten preparations now use two real Vitest runs,
removing eight launches without changing the number of examples. Median
focused duration fell from 6.61s to 3.36s. Other files overlap this work
during a full build. See MINT-45 for integrated evidence.
