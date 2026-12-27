# JMIN-6 — Trace repeated board loads across setup and exercise

[Issue #59](https://github.com/robertfmurdock/testmints-js/issues/59)

## Kind

Investigation

## Goal

Give suite owners a portable recipe for finding repeated helper costs across phases.

## Flow

A refresh scenario loads a board in setup. A navigation scenario loads it in exercise. Instrument the helper once and query invocation counts, observed durations and first versus later calls per worker, linked to attempts and phases.

## Constraints and acceptance evidence

- Run equivalent Vitest and Playwright scenarios. Keep the action visible, preserve synchronous return types, thrown errors and rejections, and invoke the callback exactly once.
- Distinguish repeated labels and nested or concurrent calls. Explain inclusive time and overlap. Never infer parentage across workers from timestamps.
- Use explicit labels only. Exclude arguments and results. Avoid double-counting [scoped resources](../work_completed/JMIN-3-resource-costs.md).
- Count actual navigations independently. A wrapper that calls the helper twice but emits one timing must fail the example. Compile the synchronous and asynchronous call sites.

## Plan

1. Compare native Playwright steps, an ordinary wrapper and [phase counters](../work_completed/JMIN-5-phase-observers.md) against the same question.
2. Publish a working recipe with a [saved-run query](../work_completed/JMIN-1-read-run.md). Close with the ordinary wrapper if it answers the question. Otherwise document the smallest remaining portability gap and defer API design.

## Execution log

- 2026-12-27 — Transferred to [MINT-29](../../../agents.d/work/MINT-29-operation-timings.md). The investigation remains open there.
