# JMIN-10 — Trace rollback and disposal through a template hierarchy

[Template lifetime](../../docs/template-design.md) · Builds on [JMIN-4](JMIN-4-shared-costs.md)

## Kind

Delivery

## Goal

Let a maintainer locate the cost and failure of closing a shared admin client separately from closing its parent service.

## Flow

Two scenarios reuse an admin client. After both finish, the owner disposes the root. Read one client release followed by one service release, each attributed to its own scope.

## Constraints and acceptance evidence

- Report release duration and outcome once per resource. Keep disposal outside individual attempt teardown totals. An unused child contributes no acquisition or release.
- Separately fail child initialization after acquisition. Observe one immediate rollback, cached failure on reuse and no duplicate release at disposal.
- Preserve native teardown failures and continued parent cleanup when child disposal fails. Missing release evidence after interruption remains unknown.

## Plan

1. Extend the managed template examples with a saved-run query and compare reporting on and off.
2. Demonstrate that charging each dependent attempt for the same release fails the query. Document the ownership rules.

## Execution log

### 2026-12-25

- The [reader](../../src/run-summary.ts) groups shared resource operations by preparation and checks the producer. A completed release includes its producer sequence. An interrupted release stays unknown and makes the recording incomplete. The [guide](../../docs/template-design.md#which-resource-failed-to-close) shows how to read disposal in order. Playwright workers write shared operations directly to the run because the final attachment is copied before worker cleanup.
- The [saved Vitest run](../../test/shared-disposal.test.ts) has two passing attempts with 2 ms teardown each, one failed 7 ms admin client release and one successful 11 ms service release. The unused child contributes nothing. Adding both releases to each attempt failed with 20 ms instead of 2. Copying shared resources into attempts failed on the admin client label. Vitest surfaced the original suite error and the Playwright worker example read its directory release after shutdown.
- The failed initializer rolls back two acquisitions in reverse order before returning the rejection. Reuse adds no wait or release. Substituting release start for completion survived the first example of interruption. Keeping the start and losing only the end now catches that mistake. Removing the active-attempt wait already failed the lifecycle suite.
- The weakest example originally compared cleanup with reporting on and off using an immediate sink. Reproduced a fresh reader's deadlock when a client write needed the service to close. Disposal now waits for writes after all cleanup. Another reader found that the parent flush could cover a missing child flush. Opening the service on an earlier page now catches that omission, as well as skipping the final wait. Restored all temporary faults.
- Delaying both writes together let the service write hide a missing wait for the child. The final examples delay each independently. Dropping child writes produced only the service report. Waiting only for the first write produced only the client report.
- `npm run build` and `npm run check` passed, including lint, type checks and 169 tests across 15 files with Chromium.

### 2026-12-26 review passes

- The Vitest example now runs the pages once and checks the native error and saved releases together. The original two equal teardown times let the reader copy the first page’s time to the second. The permissions page now requires 5 ms and fails with the copied 2 ms. The Playwright example follows both users to the same directory and checks the saved release comes after the second attempt.
- A synchronous flush concealed a discarded promise. With an asynchronous flush the service closed with an empty log instead of the profiles path. Skipping the wait for parent cleanup also left only the client closed at rejection. Each delayed write still independently catches a missing wait.
- Assigning every rollback the last completion sequence survived the earlier checks. The example now distinguishes both release times and their order before the failed attempt ends. Authorization takes 1 ms and the first attempt waits 9 ms including rollback. Reuse still costs no wait.
- Truncating the recording at client release start leaves no start for the service. Both releases must be unknown and each diagnostic must identify its own preparation. The example caught both a missing unknown result and a diagnostic blaming the passing page.
- The final fresh reader found no remaining gaps in the eight examples. All 10 temporary faults failed the intended assertions. Restored the implementation. `npm run build` and `npm run check` passed with 169 tests in 15 files.
