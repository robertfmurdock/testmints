# JMIN-4 — Distinguish shared preparation from waiting in setup

[Template lifetime](../../docs/template-design.md) · Builds on [JMIN-3](JMIN-3-resource-costs.md)

## Kind

Delivery

## Goal

Show whether sharing a login saved work when several scenarios waited for it.

## Flow

Hold one initializer open until two attempts are waiting. Release it, start a third attempt with the cached value, then query one preparation, two waits and one reuse. Counting a login for every dependent must fail this example.

## Constraints and acceptance evidence

- Keep each elapsed setup duration intact. Link waits to the shared instance and count acquisition once even when setup intervals overlap.
- Distinguish independent instances in one worker and fresh preparation after worker replacement. A retry can reuse an existing instance.
- An unused template stays lazy. Leave hierarchy, rollback and disposal reporting to [JMIN-10](JMIN-10-shared-disposal.md).
- Verify attribution with controlled synchronization, without timing thresholds or serialized shared values.

## Plan

1. Model preparation outside any single attempt and link dependent attempts.
2. Publish the concurrent example and a query separating work from waits in the template guide.

## Execution log

### 2026-12-25

- The initializer records one outcome and elapsed time under a fresh preparation ID. Its first attempt supplies the event stream. The [reader](../../src/node.ts) puts that work in `run.preparations` and links each attempt through `sharedUses`. A duplicate preparation or a link without a matching preparation on the same producer marks the recording incomplete.
- The [controlled example](../../test/shared-costs.test.ts) and [guide](../../docs/template-design.md#how-many-times-did-we-sign-in) show a 10 ms login, waits of 10 and 6 ms, then reuse. The elapsed setups remain 12, 8 and 2 ms. The token stays out of serialized events. A real Vitest retry reused the member login alongside an independent admin mint. [Playwright](../../test/playwright.test.ts) prepared fresh markup after replacing the worker. Existing lazy initialization and unused sibling examples still pass.
- Injecting an extra preparation for every dependent produced four records instead of one. Charging the second waiter the whole login produced 10 ms instead of 6. Zeroing the saved preparation lost the 10 ms cost. Restored each fault.
- The weakest example initially checked a rejected login only in raw events. Fresh readers found that the reader could report success, a failed login could appear free, or reuse could silently sign in again. Reproduced all three. The saved result now has to show one 7 ms failure, the original error reaches both callers and the initializer must run once. All three faults failed those assertions. Changing the recorded producer also exposed a missing identity check. The reader now flags that mismatch.
- Confirmed that enabling a sink after initialization records reuse without the earlier preparation. Kept the incomplete diagnostic and documented when to start recording. Rounding the initializer time passed the whole-millisecond examples. Kept the unrounded measurement and left sub-millisecond precision unspecified.
- Restored all temporary faults. `npm run build` and `npm run check` passed, including lint, type checks and 161 tests across 14 files with Chromium.

### 2026-12-25 review of the runner examples

- Split the Playwright example into native download steps, preparation across worker replacement and continuous event numbering. The retry example still follows four attempts across two workers because the previous and following tests show which preparation each worker shares. It checks worker identity against Playwright’s native report.
- The Vitest example now shows that the member’s profile request failed after a successful login. Only the member request fails once, so the admin scenario no longer depends on running second. Both runners use [the same assertions](../../test/shared-preparation.ts) for preparation and reuse.
- In isolated copies, the examples caught mislabeled native steps, a wrong worker ID, restarting sequence numbers, reporting a cached login as a wait and assigning one ID per worker. A fresh reader found that empty native steps followed by callbacks could still pass. Reproduced that fault and checked that the failed setup step carries the error. The fault then lost the expected message. A second reader could explain all four examples. `npm run check` passed lint, types and all 163 tests across 14 files.

### 2026-12-25 follow-up on scenario setup

- An independent reader still had to trace Playwright title filters into fixtures and infer the two Vitest logins. The [Playwright](../../test/playwright.test.ts) and [Vitest](../../test/shared-costs.test.ts) examples now supply the scenarios in setup. Home passes, Profile fails once in setup, then Settings uses the replacement worker. The member request goes offline once while the admin has a separate login. Each fixture counts actual initializations as well as checking the resulting value.
- Extracted [run summarization](../../src/run-summary.ts) from the saved-file reader. The controlled login examples now send events directly to that same function. The overlap names the arrival time and shows how each wait contributes to setup. The existing core example exercises producer sequencing directly. The adapter example checks continuity across two tests on each real worker.
- Moving only verification outside the Playwright step used to pass. Now the native verify step must contain the assertion diff with both greetings. The temporary fault left that step without an error. Other isolated changes exposed a wrong step title, a shifted worker ID, sequence numbers restarting per attempt, a retry reported as a wait, a single ID per worker, an unreported second sign-in, an overstated wait and a failed login reported as successful.
- A fresh reader found that both attempts could appear to pass after a rejected login when no runner result was present. Reproduced the gap by defaulting to passed without a runner result. The example now checks both failed statuses and catches the fault. A new reader confirmed the rejection example. The build passed and the final `npm run check` passed lint, types and all 163 tests across 14 files.
