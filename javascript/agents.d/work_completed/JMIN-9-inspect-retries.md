# JMIN-9 — Keep earlier failures visible when a retry passes

[Issue #55](https://github.com/robertfmurdock/testmints-js/issues/55) · Supports [JMIN-1](JMIN-1-read-run.md)

## Kind

Delivery

## Goal

Let a developer inspecting a saved run see why the first attempt failed even when the next attempt passed.

## Flow

Inspect a Playwright run where a timeout prevented a phase attachment and a retry succeeded. Find the timeout and the successful retry separately. Then add another test with the same display title.

## Constraints and acceptance evidence

- Reproduce the lost runner-only failure through `testmints inspect` before changing the reader. Verify the diagnostic, attempt identity and exit behavior.
- Cover a runner hook failing after successful verification. Preserve test-level results when older artifacts or Vitest cannot attribute them to an attempt. Never guess from title or file order.
- Keep valid records before a truncated tail, diagnose unsupported versions and distinguish a missing end from a pass. Preserve nonzero exits for failed and incomplete runs.
- Keep attempt history distinct from the runner's final verdict. Show a clean completed run that exits successfully.

## Plan

1. Capture real adapter output and exercise the CLI before and after the fix. Use controlled copies for truncation and version cases.
2. Preserve available correlation in the reporters and inspector. Leave the public Node API to JMIN-1.

## Execution log

- 2026-12-22 — Ran the built CLI on a Playwright timeout with one retry and two same-title
  repetitions. The original inspector showed two passes and exited 1 for incomplete artifacts.
  Its last-result-per-test map hid the recorded 500 ms timeout.
- Added optional attempt IDs to Playwright runner results and a separate final verdict to both
  adapters' v1 manifests. Match only explicit test and attempt IDs. Keep unassigned results at
  test level and use recorded failures when a legacy manifest lacks a verdict.
- Replayed the original run and saw the diagnostic at test level. Fresh CLI output showed
  the timeout on attempt 0, the pass on retry 1 and a different test's pass on attempt 0.
  Playwright passed while inspection exited 1 for incomplete artifacts. A complete hook-failure
  retry exited 0 and retained the first attempt's successful verification and hook error.
- Verified Vitest hook attribution, clean and failed runs, a truncated runner tail, a missing
  attempt end and an unsupported event version. `npm run build` and `npm run check` passed
  (58 tests). The public reader remains with JMIN-1.
- Readability pass — grouped CLI output by heading in the test helper so each example checks
  its own attempt or test. Temporarily dropped failed runner results in the inspector. The
  timeout example saw two attempts instead of three, and the hook example reported a pass
  for the first attempt. Restored the reader before running the full check.
