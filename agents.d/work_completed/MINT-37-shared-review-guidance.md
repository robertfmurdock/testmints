# MINT-37 — Give contributors one place to find shared test review guidance

## Goal

A contributor entering through either AGENTS file can find where to
record a review principle that applies to both suites and where to keep
a runner-specific convention.

## Flow

Review a proposal to keep a test because it records today's behavior.
From both entry points, find how to decide whether anyone wants that
behavior preserved. Then look up the rule about visible Vitest registration.

## Constraints and acceptance evidence

Compare [the testing guide](../context/TESTING.md) with [the JavaScript
philosophy](../../javascript/docs/project-philosophy.md). Preserve the
separate questions of what the example teaches and what mistake it catches.
Keep Vitest registration, TypeScript fixtures and local review expectations
in their applicable scope. Respect the [skill design notes](../../docs/design/testmints-skill/README.md)
and preserve both historical logs.

## Plan

1. Trace the overlapping advice through [root instructions](../../AGENTS.md)
   and [package instructions](../../javascript/AGENTS.md). Choose one
   maintained location for each shared decision and link to it. Keep
   portable advice in the skill and repository practice in project guidance.
2. Walk both review questions from each starting point. Check that a
   Kotlin contributor finds the shared decision without inheriting a Vitest
   requirement and that a package contributor still finds the local example.

## Execution log

- 2026-12-28 — Opened from [MINT-33](../work_completed/MINT-33-shared-philosophy.md).
- Compared the package philosophy with the tracked skill and testing
  guide. Kept phase design in the skill. Moved the two review questions
  and the reporter example into the guide and reused one [fresh reader
  prompt](../context/fresh-reader.md). Preserved the stronger package
  review requirement and updated pointers in the historical log.
- Followed both AGENTS files to the insertion example. Matching by position
  would lose the old test's saving and fail the ranking assertion. Both
  routes reach the package's visible Vitest registration rule without
  applying it to Kotlin.
- The Gradle incoming reference report and filename search found only
  MINT-33. Updated its links for all four completed cards. Checked local
  links, anchors, queue status and whitespace. No code or tests changed.

## Outcome

The [testing guide](../context/TESTING.md#what-a-test-makes-permanent)
owns shared review practice. The [package conventions](../../javascript/docs/project-philosophy.md#runner-registration)
keep the JavaScript registration, type checks and review bar together.
Both use the same reader exercise.
