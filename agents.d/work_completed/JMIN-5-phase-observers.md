# JMIN-5 — Count application activity during Playwright phases

[Issue #57](https://github.com/robertfmurdock/testmints-js/issues/57)

## Kind

Investigation

## Goal

Give a dashboard developer a runnable fixture that shows requests and application updates beside phase durations for unchanged scenarios.

## Flow

A dashboard keeps updating after all builds finish. Compare a quiet board with one that still commits updates during verification. Can a Playwright fixture expose that difference without changing the scenario? First prove attribution with known request counts in adjacent phases. Count a request that spans exercise and verify once at its start. Explain why observation alone cannot establish cause.

## Constraints and acceptance evidence

- Repeat with a second numeric counter such as React commits. Associate named, unit-bearing samples with [JMIN-1](../work_completed/JMIN-1-read-run.md) attempts. Exclude headers, bodies and assertion data.
- Isolate two concurrent attempts and a retry. Distinguish measured zero, missing samples, skipped phases and interruption.
- Throw an assertion while an observer fails. Preserve the assertion, detach listeners and complete cleanup. Bound slow sampling and explain which time enters phase durations.
- Compare enabled and disabled runs without changing routing or caching.
- Make one sample fail on the active board. The report must distinguish this gap from a measured zero on the quiet board. An ordinary fixture and documented query can close the investigation.

## Plan

1. Try native fixtures, phase boundaries and the existing sink. Document any missing adapter access.
2. Deliver the fixture, example query and recommendation on whether a public extension is needed.

## Execution log

### 2026-12-26

- Keep the [fixture and saved-run query](../../examples/activity/README.md) local.
  Playwright owns the sink and step wrapper. Wrapping ordinary mint callbacks answers
  this question. Exact executor boundaries including scope release would need more
  access. The example relies on the reporter’s internal run directory and retry IDs.
  No public extension proposed.
- Ran the same dashboard on two Chromium workers with observation enabled and disabled.
  Exercise started one request and verification started two. Quiet and active verification
  recorded zero and two renders respectively. Failing the active baseline left requests
  intact and renders missing. One pair of enabled/disabled verify times was 15/40 ms
  for quiet and 13/40 ms for active. That variation does not establish probe cost.
- The [failure examples](../../test/activity.spec.ts) stalled the final read during an
  assertion failure, checked listener removal and feed release, then retried successfully.
  The [report checks](../../test/activity.test.ts) compare the missing first sample with
  zero on retry, skipped verification after an offline feed and a hard timeout.
- Swapping request starts for completions failed with 0 then 3 instead of 1 then 2.
  Fresh readers found that constant durations, treating a missing baseline as zero and
  substituting setup counts for teardown could pass. Reproduced all three faults.
  Comparing saved durations, losing the first read and clearing the board in teardown
  exposed each one. Restored the implementation. Also reproduced and fixed a blank
  counter reporting zero and a null sidecar hiding the run.
- The failure report takes the most context because it compares several outcomes.
  Kept the Playwright scenarios separate and checked their different meanings together
  in one saved run.
- Making detachment conditional on a successful final read failed the existing native
  error check. Playwright reported one leaked listener in place of the build assertion.
  Restored unconditional detachment. Verified with npm run build, npm run check
  (173 tests in 16 files), the standalone query and git diff --check.
