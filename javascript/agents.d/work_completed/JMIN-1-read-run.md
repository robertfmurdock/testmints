# JMIN-1 — Read saved Vitest and Playwright runs from TypeScript

[Issue #55](https://github.com/robertfmurdock/testmints-js/issues/55)

## Kind

Delivery

## Goal

Let a developer rank passing scenarios by verification time using a public Node entry point without starting a runner.

## Flow

Read a saved directory from a standalone TypeScript script. Rank two passing scenarios by verification duration. Add a skipped verification and a failed retry, then confirm neither enters the ranking as a fast pass.

## Constraints and acceptance evidence

- Run the typed example against real artifacts from both adapters. Preserve producer, test and attempt identity, ordered phases, durations, skips and native outcomes. Keep ranking in caller code.
- Keep runner-only results visible. A failed runner hook after successful verification must remain a failure. Keep test-level outcomes separate when retry attribution is unknown.
- Read existing artifacts. Diagnose unsupported versions, malformed tails and interrupted attempts while retaining valid records. Never display an unfinished attempt as passed or invent a zero duration.
- Use the same reader in `testmints inspect`. Preserve error detail and nonzero exits for failed or incomplete runs. Keep ordinary definitions and the executor unchanged.
- Compile the packaged example without casts or explicit generics. Add a rejection fixture for an invalid phase name. Prove the ranking catches sorting by total duration by reversing the two orderings.

## Plan

1. Reuse the interpretation established in [JMIN-9](JMIN-9-inspect-retries.md). Compare the query with the inspector on the same artifacts.
2. Extract decoding from `src/cli.ts`, publish the Node export and exercise it from a packaged TypeScript consumer.
3. Move retry attribution examples to the typed reader so tests can use structured attempts directly. Keep focused CLI checks for diagnostics and exit codes, and simplify fixture identity setup.

## Execution log

- 2026-12-22 — Published `readRun` through the package's `/node` export and moved the
  inspector onto the same interpretation. Preserve unassigned test results separately.
  The [ranking example](../../examples/rank.mts) excludes tests with unattributed failures
  and refuses incomplete runs. No changes to definitions, execution or artifact writers.
- Compiled the example in strict mode against an unpacked npm tarball without either runner
  installed in the consumer. Compared its output with the packaged inspector on the same
  fresh Vitest and Playwright recordings. Each returned two ranked passes. Inspection also
  showed the skipped verification after a download failure and the Playwright hook failure
  after successful verification. Both final verdicts passed.
- Controlled phase durations in the automated examples so the 103 ms export verifies in
  1 ms and the 23 ms alternative verifies in 20 ms. Temporarily sorting by total duration
  put the 20 ms verification first and failed both ordering assertions. Restored the example.
- `npm run build` and `npm run check` passed, including the invalid phase name fixture
  and 62 runtime tests. Checked incoming links and updated all five references.
- Test review — [reader examples](../../test/read-run.test.ts) now check identity against
  the recording, reorder phase records, and cut verification short while leaving a passing
  runner result. The CLI also checks an older recording with no final verdict.
- The [ranking tests](../../test/ranking.test.ts) share one offline npm tarball installation
  through `createMint` and give each recording its own directory. Both runners record the
  20 ms verification before the 1.25 ms verification. The latter has 100 ms of setup.
  Vitest also records a 0.5 ms verification followed by a test-level cleanup failure.
- Reversed nine temporary faults after checking the failing assertions. Both rankings
  reversed when sorting was removed or total time was used. Ignoring either kind of hook
  failure admitted an extra row. Using file order reversed the phases. Fabricating a zero
  duration added an unfinished verification. Ignoring a legacy failure changed exit 1 to 0.
  Accepting an unsupported manifest or ranking a damaged run caused unexpected success.
- `npm run build`, `npm run check` (67 tests) and `git diff --check` passed.
- Executable examples review — start with the time spent verifying a saved member report.
  [Vitest](../../test/mint.test.ts) opens a real file and [Playwright](../../test/playwright.primary.spec.ts)
  downloads one. The reporter examples compare native steps to recorded phases by test ID
  and check that both member names survive a failed assertion. The CLI and stopped-worker
  examples each exercise their own subject.
- Rechecked the nine faults above and tried seven more, restoring each after inspection.
  Closing resources before verification failed on the file read. Omitting the teardown
  wait left the mailer open. Releasing in acquisition order disconnected before rollback.
  Disabling reporting bypassed the failing sink. Reordering errors displaced the primary
  failure. Accepting a misspelled phase registered a broken definition. Adding 1 ms to
  verification disagreed with the original recording.
- Final checks passed with 75 Vitest tests across nine files, including the Playwright
  suite and offline package consumer. The Playwright retry example deliberately fails
  its first attempt. The build and whitespace check passed.
