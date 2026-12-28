# JMIN-3 — Report acquisition and cleanup for attempt resources

[Issue #56](https://github.com/robertfmurdock/testmints-js/issues/56)

## Kind

Delivery

## Goal

Let a developer count dashboard launches and find expensive shutdowns without wrapping resource callbacks.

## Flow

Start one server through `scope.using()`. Query its startup cost using [JMIN-1](JMIN-1-read-run.md), then show shutdown separately. Next acquire two servers with the same label and force them to finish in reverse start order. Finally fail verification and follow both releases.

## Constraints and acceptance evidence

- Record distinct identities, owner, reportable label, monotonic durations and outcomes. Record `scope.defer()` as cleanup only. Exclude shared scopes until [JMIN-4](JMIN-4-shared-costs.md).
- Distinguish acquisition failure, release failure and interrupted recording. Missing release evidence cannot establish a leak.
- Break the sink during a failed assertion and failed cleanup. Preserve the original error, secondary failures and reverse disposal order.
- Read old artifacts and compare enabled and disabled cost. Document visible labels and invisible external resources. Never capture arguments, credentials or returned objects.
- Compare reporting disabled, enabled and failing against the same controlled callbacks. If A starts first but B registers first, release A then B exactly once. Catch a reporter that changes this order or hides its own failure.

## Plan

1. Exercise the public scope through a registered scenario and collect correlated events.
2. Show a typed query for counts and separate acquisition and release costs.

## Execution log

### 2026-12-25

- Added attempt-local IDs and monotonic start/end measurements for acquisition, release and deferred cleanup. Writes queue in sequence and drain at phase boundaries. An earlier rejected write marks the attempt end so the reader can report an incomplete recording even if all resource events were lost.
- [The reader example](../../README.md#how-often-did-tests-start-a-server) counts successful launches and shows each shutdown. Shared scopes and external resources stay out of the report. Existing v1 artifacts remain readable. Ran the executor from 7d6d874 with one scoped dashboard and read the result with the new reader. It passed with four phases, no diagnostics and an empty resource list.
- [The examples](../../test/resource-costs.test.ts) exercise a real Vitest server and a controlled overlap. A starts before B, B registers first, verification fails and A fails to close. Disabled, working and rejecting sinks preserved both error objects and exactly one close each in A, B order.
- Reversed the disposal loop and saw B, A instead. Suppressed the write failure flag and saw a complete run. Restored both faults. Fresh readers identified weak evidence for deferred work and interrupted recordings. Strengthened the examples and confirmed they reject skipped or zero-cost deferred cleanup, a spurious release after startup failure, ignored deferred starts, lost surviving timings, an unflagged missing acquisition and resources pooled across attempts.
- Local Node 26.15.1 microbenchmark with one trivial scoped acquisition and release per attempt. Median microseconds per attempt over five warmed batches were 1.6 disabled, 18.9 with JSON serialization in memory, 21.7 with an always-rejecting sink and 471.7 with the NDJSON file sink. Batch sizes were 10,000, 10,000, 2,000 and 100 respectively. These include phase reporting and are illustrative, not thresholds.
- The overlap alone could hide a reader matching shutdowns by launch position. Added sequential launches and verified that assigning the first shutdown to the first launch fails. Also confirmed that forcing failed startup costs to zero fails. Restored both changes.
- Checked shutdown order directly in the sequential case. Sorting by launch ID produced A, B where B, A was required. Restored reverse registration order and confirmed the example with a fresh reader. Final `npm run check` passed lint, types and 156 tests across 12 files with Chromium access.

### 2026-12-25 review of the executable examples

- Split [saved costs](../../test/resource-costs.test.ts) from [resource lifetimes](../../test/resource-reporting.test.ts). The internal [attempt reader](../../src/attempt-recording.ts) accepts events in producer order. The public Node API is unchanged. Only the two examples about real saved files launch Vitest. The lifecycle examples no longer create synthetic manifests or runner results.
- The hardest example is the overlap. A reader has to follow both elapsed time and registration order. Each server now owns its startup and shutdown times. The setup holds A until B registers, and the assertions compare both the caller's cleanup order and the recorded sequence. Keeping those observations together exposes a report that disagrees with what the callbacks did.
- Rechecked the original faults in isolated copies. Fresh readers also found that skipping the pending launch wait left a server open and that a reporter could lose only start events without admitting a write failure. Added a concurrent login failure and distinguished partial from total loss. Discarding completions after a rejected start now fails with zero completions instead of four. The two suites caught all 20 temporary faults, including dropping the second resource and treating every outcome as successful.
- A final reader pointed out that surviving end events could still disappear from the summary. A 21st fault discarded costs whenever a write failed. The strengthened partial-loss example now fails with zero dashboards instead of two, and total loss still yields no costs. A fresh reader confirmed the distinction. The build passed and `npm run check` passed lint, types and all 158 tests.

### 2026-12-25 overlap example follow-up

- Replaced the hand-controlled promise and clock arithmetic with two launches in `Promise.all` and Vitest fake timers. Both use the same launch and close functions. A takes 11 ms to start and B takes 2 ms, so B registers first. The test awaits both launches and observes verification followed by A and B completing shutdown.
- Rechecked the 21 earlier faults in isolated copies. Fresh readers identified three more mistakes. Ignoring the paired close promises loses the shutdown outcomes. Finishing cleanup before verification puts verification last. Starting cleanup early and awaiting it after verification puts the first close before verification. All three fail the callback order assertion.
- A fresh reader confirmed that the callback log shows A failing before B starts and B finishing, with both original errors in order. The final `npm run check` passed lint, type checks and all 158 tests.
