# MINT-63 — Make the JavaScript examples teach what they prove

## Goal

A reader can distinguish registration from execution, an inferred result from
an unchecked value, and an encoded plus from a literal plus.

## Flow

Review the earlier adoption, shared factory and validation examples. Trace
the conditions in their names to the behavior a consumer sees.

## Constraints and acceptance evidence

Keep each rule at its narrowest boundary. Verify isolated consumers, the
browser download and the compiler against plausible mistakes.

## Plan

Reproduce fresh readers' findings in a disposable copy, refine the examples
and have new readers check them. Preserve the playful names.

## Execution log

- 2026-12-30 — Independent readers rated teaching below the bar for the
  configured type fixture and packed runner examples. The compiler accepted
  an unchecked output. The browser still downloaded a simple map when XML
  encoding was removed.
- Moving key validation to execution survived until the misspelled
  teardown example called validation alone. Replacing the configured
  output with `any` now leaves an unused expected error. Removing XML
  encoding truncates the download at the new fragment marker.
- The packed consumers and opening example now name the encoded input.
  Dropping the Vitest attempt title still left a named runner result and
  passing verification. The new check failed on the unnamed attempt.
  It relies on each isolated consumer running one example.
- A fresh reader rated readability and teaching respectively at 10/10
  and 10/10 for the packed runners, opening example and validation,
  9/10 and 10/10 for inference, and 9/10 and 9/10 for the journey and
  release check. The latter would need to pair results by identity if a
  consumer started exercising multiple scenarios.
- Earlier readers gave the Node recipe and consumer, core import check
  and changed Playwright example 9/10 on both measures. A real TAP run
  put console output before the export result, so the existing check
  distinguishes it from attributed diagnostics. Keep the recipe focused
  on successful exports. Its happy path cannot prove cancellation
  ordering. See the separate [timeout probe](MINT-60-runner-cancellation.md).
  The core package check covers importability. The existing retry example
  cannot establish reuse across worker processes and was outside the change.
- JDK 21 Gradle `:javascript:check` passed. The 12.9.0 candidate passed
  `:javascript:verifyRelease` with isolated core, Vitest and Playwright
  consumers. Nothing was published.

## Outcome

The examples distinguish what the compiler, validation, browser and
installed package each guarantee. No runtime or API change.
