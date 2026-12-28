# MINT-45 — Coordinate a review of Linux verification after MINT-39

## Goal

Shorten the wait for a trustworthy Linux build. Decide which additional changes earn their cost after [the local review](../work_completed/MINT-39-verification-time.md#outcome).

## Flow

Follow a push through the [workflow](../../.github/workflows/main.yml). Compare versioned assembly and verification with recent runs, identify the last work to finish and check the evidence a release owner receives.

## Constraints and acceptance evidence

Separate build, preparation and publication. Distinguish a fresh runner from a cache miss. Check task outcomes, test counts, skipped targets and failures. Use timestamps as bounds when work overlaps. A single green run establishes compatibility, not a speedup. Never trigger a release solely to time it.

## Plan

1. Record the new run, revision, cache evidence and remaining uncertainty.
2. Assign independent reviews of expensive consumer builds and repeated runner work. Link their cards here. Rank proposals by actual wait, design quality, risk and effort.
3. Pilot justified changes, challenge the remaining opportunities and verify the combined result. Record what would reopen rejected ideas.

## Execution log

- 2026-12-28 — Earlier Linux Build steps ranged from 126 to 429 seconds. Start with the first push containing MINT-39.

- Delegate [logging consumers](MINT-46-logging-consumers.md) and [reporting boundaries](MINT-47-reporting-boundaries.md) independently.

## Outcome

Pending Linux evidence.
