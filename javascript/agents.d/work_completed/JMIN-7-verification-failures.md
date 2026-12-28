# JMIN-7 — Retain multiple non-throwing verification failures

[Verification direction](../../docs/library-direction.md)

## Kind

Investigation

## Goal

Show how a team using a non-throwing assertion library can see every failed check and still release resources.

## Flow

A member saves a profile. Verify the returned name and locale with Playwright’s `expect.soft`. First show a correct save, then return two wrong fields and inspect both native diffs. Compare the runner verdict with the recorded verify outcome before introducing an adapter.

## Constraints and acceptance evidence

- Demonstrate a passing case, two recorded failures, and an ordinary throw after recording a failure. Show useful runner diagnostics for all failures, including cleanup errors.
- If a local adapter is needed, finalize automatically within verify, including asynchronous checks. Isolate concurrent attempts and preserve ordinary throw and rejection behavior.
- Keep application Result and Either values usable as data. Avoid global collectors, assertion inspection or universal failure shapes.
- Verify both distinct diagnostics survive teardown and release errors. Keeping only the last check must fail the example. An ordinary native recipe can close the investigation.

## Plan

1. Demonstrate adoption in a real Playwright scenario. Add a local adapter only for a demonstrated gap in native behavior.
2. Deliver a runnable integration example and update the direction log with evidence for or against core support.

## Execution log

### 2026-12-26

- Ran the profile save with plain `expect.soft`. Playwright failed with both Ada/Grace and
  en-GB/fr-FR diffs while the recorded verify phase passed. A subsequent throw failed verify.
  Playwright also printed both reset and close errors alongside the diffs.
- Kept [verifySoftly](../../test/playwright.profile.spec.ts) local to the example. It awaits the
  checks and reports the increase in this test's error count on normal completion. Playwright
  owns the diffs. Throws and rejections propagate unchanged. No application data or assertion
  shapes enter the decision. See the [decision](../../docs/library-direction.md#playwright-soft-assertions-2026-12-26).
- Ran the [integration example](../../test/playwright.test.ts) with two Playwright workers.
  Removing the first native error left the count intact but failed the name diff assertion.
  Removing finalization or skipping the await left verify passed and failed the phase assertion.
  Restored each fault.
- Fresh readers found the single-failure boundary and earlier-error attribution were weak.
  Reproduced both surviving mistakes. The revised example catches a threshold of two and a
  summary that counts the earlier offline error with the new locale failure.
- `npm run check` passed lint, types and 170 tests outside the sandbox after the sandboxed
  browser suite failed. Reproduce the investigation with
  `npm test -- test/playwright.test.ts -t "profile diff"`.

### 2026-12-26 — Review of the executable examples

- Moved report extraction out of the assertions. The examples now show the runner and phase
  verdicts side by side. The rejected lookup uses the same awaited read as a correct save.
- Reproduced missed failures with temporary changes. Skipping close or closing twice now fails
  the observed close count. Using the number of earlier errors as the new count reports two
  instead of one. Replacing the original TypeError with a generic Error loses the native type.
- Kept diagnostic order flexible. Reversing the report still shows all the relevant diffs.
  The example names describe which errors survive, without promising a display order.
