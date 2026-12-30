# MINT-61 — DEFERRED until 13.0.0 — Make runner cancellation the default

## Goal

**Deferred until the next major release. Do not start during 12.x.**
Give suites the cancellation behavior introduced by
[MINT-60](../work_completed/MINT-60-runner-cancellation.md) without
requiring an opt-in. Keep migrated suites working unchanged.

## Flow

Run a suite that omitted the option and another that opted in during
12.x. Cancel the attempt while setup is opening a map. Each waits for
setup, skips export, and releases the page. A scenario that cancels an
application save with its own controller can still verify its draft.

## Constraints and acceptance evidence

- Keep the positive opt-in accepted as a compatibility spelling. Compile
  and run an unchanged migrated consumer and a consumer that omits it.
- Remove the path that continues ordinary phases after runner cancellation.
  Keep the shared evidence for active work, reporting and cleanup failures.
  Preserve runner-specific limits on interruption.
- Retire the deprecation notice. Document the breaking default and migration
  for users who had handled a runner abort as application data.

## Plan

1. At the 13.0 release review, check the shipped 12.x contract and feedback.
2. Promote that policy in core, simplify adapters and remove obsolete
   compatibility tests. Verify supported consumers and release notes.

## Execution log

- 2026-12-30 — Reserved for 13.0.0 at RoB's request. MINT-60 owns the
  opt-in and deprecation during 12.x.

## Outcome

Deferred. No 13.0 behavior is part of the 12.x work.
