# MINT-44 — Observe one Playwright worker replacement from both sides

## Goal

A reader can see how replacing a failed worker changes both shared preparation and producer event order.

## Flow

Visit Home, fail Profile once, retry and visit Settings. Match the real workers to the recording and check fresh preparation and each producer sequence.

## Constraints and acceptance evidence

Preserve the native report, raw events and saved-run checks from both launches. Break the sequence to prove the raw observation matters. Keep unrelated runner and inspector actions separate.

## Plan

Use one exercise in the Playwright suite. Compare launch count and suite times with [MINT-39](MINT-39-verification-time.md).

## Execution log

- The first integrated TypeScript check spent 12.7s on Playwright. Two identical markup runs took 1.4 and 1.0 seconds.
- A single retry now supplies the native report, saved attempts and raw
  event streams. The named sequence assertion compares raw producer IDs
  to the original and replacement workers observed through their shared
  preparations. Each stream must cover two tests and count from zero
  without resetting. Separate timeout and inspector actions stay intact.

- Temporarily reset the producer sequence on each attempt. Preparation
  and native assertions still passed. The raw stream for worker 0 restarted
  at zero where the sequence assertion expected 14. Restored the producer.
  `npm test -- test/playwright.test.ts -t 'on retry the new Playwright worker'`
  passed in 959 ms (one selected, ten filtered out).

## Outcome

The [Playwright suite](../../javascript/test/playwright.test.ts) exercises
one worker replacement instead of two identical runs. Both observations now
describe the same four attempts. MINT-39 tracks the integrated elapsed time.
