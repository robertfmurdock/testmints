# MINT-46 — What does each logging plugin consumer prove?

## Goal

A maintainer can change logging configuration and get precise failures without paying for redundant TestKit builds.

## Flow

Trace each of the six functional cases from the consumer script to the task and observable log or verdict. Identify which decision, if any, can be exercised directly.

## Constraints and acceptance evidence

Preserve real plugin installation, platform defaults and explicit options, combined targets, fresh console output, failed verdicts and timing inspection. Show a fault the proposed boundary catches. Keep the current builds if moving the check would weaken the example.

## Plan

Review the [fixture](../../plugins/mint-logs-plugin/src/functionalTest/kotlin/com/zegreatrob/testmints/logs/plugin/PluginFunctionalTest.kt) and [compilation trial](../work_completed/MINT-43-fixture-compilation.md). Compare a bounded pilot with the same cache state if warranted. Report back to [MINT-45](MINT-45-linux-verification.md).

## Execution log

- 2026-12-28 — Start with existing XML and the plugin implementation. Coordinate any builds with the timing runs.

## Outcome

Pending review.
