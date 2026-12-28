# MINT-41 — Exercise comparison decisions without starting a runner per input

## Goal

An author changing the comparison example can check how it ranks and excludes tests with fewer repeated Vitest launches.

## Flow

Compare runs with changed timings, incomplete evidence or different workloads. Preserve the reasons a reader sees and the totals they can trust.

## Constraints and acceptance evidence

Keep the standalone example copyable. Keep real runner, packed CLI and saved-file evidence for their integrations. Exercise a plausible fault. Preserve scenario clarity and isolation.

## Plan

Separate decisions from recording where practical. Compare focused times and runner launches with [MINT-39](MINT-39-verification-time.md).

## Execution log

- Warm file took 20.03s. Runner agent owns the example and comparison tests.

- 2026-12-28 — The [standalone example](../../javascript/examples/compare.mts)
  now accepts the fields it uses from a saved run. The CLI still reads
  real directories. TypeScript resolves the public Node entry point to
  source for local checking. The packed consumer compiles separately
  without that mapping. The first typecheck caught two ES2023 array
  methods in the newly included example. Used ES2022 equivalents.
- Read the [suite](../../javascript/test/compare.test.ts) in order and
  traced the assertions. The weakest precedence case could pass because
  its attempt had already failed. It now gives a passing attempt both
  skipped and failed results. A separate failed-then-passed result pair
  catches taking only the latest verdict. Attempts, runner results and
  broken phases are visible without reconstructing edited event streams.
- The 15 CLI examples keep real insertion, duplicate titles, skips,
  retries, failed hooks, overlapping clocks, interrupted attempts, absent
  results and malformed files. Direct cases establish decisions after
  reading. They cannot establish what the adapter emits.
- Five temporary faults failed at the intended observations. Taking the
  last verdict or accepting duplicate phases ranked an excluded test.
  Averaging four samples lost the 100 ms median. Counting missing tests
  turned a zero change into a 253 ms saving. Removing the empty-side
  guard accepted both incomplete requests. Restored each change.
- Node 24.16.0 and npm 11.19.1 passed `npm run typecheck`, Biome on the
  affected files and `npm test -- test/compare.test.ts` (47 passed in
  11.00 s after fault restoration). The earlier 20.03 s observation
  ran alongside other files and cannot establish a focused speedup.

- Independent review identified three reader regressions that the direct
  examples could miss. Restored them at [readRun](../../javascript/test/read-run.test.ts).
  Each uses a fresh member report and changes the relevant stream. Keeping
  only the last runner result lost the earlier failure. Dropping incomplete
  attempts lost the interrupted retry. Deduplicating phase names lost the
  second duration. All three reversible faults failed at those observations.
  Restored the reader and ran `npm test -- test/read-run.test.ts test/compare.test.ts`
  (58 passed in 7.53 s). Typecheck and Biome passed. Node 22.13 with type
  stripping also imported the example from stdin and with a nonexistent
  entry path after guarding the fallback for older Node versions.

## Outcome

The 45 original scenarios remain, with two additional empty-side checks.
The suite schedules 29 board launches (12 pairs and five repeated runs)
instead of 100 (35 pairs and 30 repeated runs). The separate Vitest
hook and Playwright runs remain. Three new reader examples start one Vitest
process apiece, for a net reduction of 68 invocations. MINT-39 owns integrated measurements
and independent review.
