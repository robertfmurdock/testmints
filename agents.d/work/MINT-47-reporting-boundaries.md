# MINT-47 — Find reporting rules that can be tested closer to their owner

## Goal

Help a contributor see which reporting behavior broke without repeatedly starting a runner to vary one input.

## Flow

Follow a recorded failure or incomplete attempt from the runner through saved data to the reader. Compare the Kotlin and TypeScript boundaries. Identify the repeated setup and what only a real runner can demonstrate.

## Constraints and acceptance evidence

Keep native registration, verdicts, retry identity, cleanup and file compatibility visible where they matter. A fabricated report cannot prove a producer emits it. Retain every distinct assertion and show a realistic fault still fails. Respect the [suite review standard](../context/TESTING.md#review-the-final-suite-twice).

## Plan

Use the [comparison review](../work_completed/MINT-41-comparison-boundary.md) and current runner reports to choose one promising variation. Try a simpler design if justified, compare focused checks and report the decision to [MINT-45](MINT-45-linux-verification.md).

## Execution log

- 2026-12-28 — Inspect remaining repetitions. Leave the already reviewed worker retry alone unless new evidence changes the decision.

## Outcome

Pending review.
