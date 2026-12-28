# MINT-38 — Apply the 9/10 review standard across TestMints

## Goal

A contributor reviewing any TestMints suite can find the same expectations
for readability and how clearly examples communicate the feature.

## Flow

Follow either contributor entry point. Decide what to report about the
weakest example and when to involve a fresh reader.

## Constraints and acceptance evidence

Keep one repository standard. Preserve the [original rationale](../../javascript/docs/rob-log.md#2026-12-23--the-bar-and-who-decides)
and distinguish the reader's judgment from the author's self-assessment.
Checking the guidance cannot establish the quality of existing suites.

## Plan

1. Move the package standard into the shared review steps.
2. Check both paths and historical references.

## Execution log

- 2026-12-28 — Listed active work and requested MINT-38. This decision
  extends [MINT-37](../work_completed/MINT-37-shared-review-guidance.md).
- Moved the two criteria and weakest-example report into the shared
  guide. Resolved the earlier optional review wording for new or reworked
  suites. Preserved the history in [RoB’s log](../../docs/design/testmints-skill/rob-log.md#2026-12-28--one-review-standard-for-testmints).
- Checked both entry points, the previous anchor and the archive links.
  The Gradle reference report and filename search found no incoming links.

## Outcome

The [shared standard](../context/TESTING.md#the-bar-is-9-out-of-10)
applies to every suite in this repository. Package-specific rules for
registration and compiler fixtures remain local.
