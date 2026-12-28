# JMIN-11 — Record the test file on Vitest runner results

Found in [JMIN-2](JMIN-2-compare-runs.md)

## Kind

Delivery

## Goal

Let someone reading a saved run identify a skipped or plain Vitest test by its file, as they can
for a test that ran with `mint`.

## Flow

A suite skips a test and inserts another above it. Compare a run from before with one from after.
The skipped test appears once, with its full title and its skipped outcome.

## Constraints and acceptance evidence

- Attempt titles include the file and runner results leave it out. Give both the same full title,
  including `describe` names. Check nested suites and two files that share a test title.
- Keep reading older recordings, whose results have no file. Decide whether the comparison example
  still needs its lookup and its `cannot match file` outcome for them, and record why.
- Check how the longer title reads in `testmints inspect`. Playwright titles already include the
  file, so leave them alone.
- Consider recording the Vitest project name at the same time. Without it, runs of different
  projects can match. Leave it out if it needs a format change.

## Plan

1. Show the missing file with a skipped test in a real recording, then record it in the reporter.
2. Rerun the comparison examples. Remove the `Known limit:` comment if the limit is gone.

## Execution log

- 2026-12-23 — Reproduced the gap in a real recording of `test/fixtures/board-suite.case.ts`
  with one passing test and one skipped test: `producer-*.ndjson` recorded
  `test/fixtures/board-suite.case.ts > draws a trend`, while `runner.ndjson` recorded
  `draws a trend` and `exports the history`.
- Updated `TestmintsReporter.onTestCaseResult` in [src/vitest.ts](../../src/vitest.ts) to record
  `${testCase.module.relativeModuleId} > ${testCase.fullName}`, matching Vitest's `task.fullName`
  and `formatCollectedAsString`. Playwright already includes the file, so it is unchanged.
- Verified with `testmints inspect` on both the pre-fix and post-fix recordings: older recordings
  still read cleanly without error, and new recordings now display the same file-qualified title
  on both the attempt heading and the runner result line.
- Removed the `fullTitle` lookup, `mayDifferOnlyByFile`, `cannot match file` outcome, and its
  `Known limit:` comment from [examples/compare.mts](../../examples/compare.mts), and updated
  [README.md](../../README.md#did-setup-get-cheaper). Decision: keeping the workaround for
  pre-fix recordings would bloat the copyable example with legacy logic for a fixed bug; `readRun`
  and `inspect` still read older recordings without change, and the README notes that older
  Vitest recordings omit the file on plain and skipped tests.
- Decision on Vitest project name: left it out. Vitest's own `task.fullName` and JSON reporter
  keep `projectName` separate from `fullName`, so recording it cleanly would require adding a
  field to the event format rather than changing `title`. Kept the project `Known limit:` comment
  in [examples/compare.mts](../../examples/compare.mts).
- Added [test/reporting.test.ts](../../test/reporting.test.ts) evidence asserting that the
  runner result title matches the attempt title and covering nested `describe` suites and
  skipped tests across two files that share the same test names (`alpha.case.ts` and
  `beta.case.ts`). Tightened the skipped-and-inserted example in
  [test/compare.test.ts](../../test/compare.test.ts) to assert
  `before: ["passed"], after: ["skipped"]`.
- Verified with a reversible fault reverting `src/vitest.ts` to `testCase.fullName`: all three
  affected tests failed on the intended assertions (`workload.removed` contained the skipped test,
  and both reporting tests saw titles missing the file prefix). Restored `src/vitest.ts`.
- Updated incoming links in [JMIN-2](JMIN-2-compare-runs.md) and
  [docs/rob-log.md](../../docs/rob-log.md). `npm run build`, `npm run check` (90 tests across 10
  files), and `git diff --check` passed.
