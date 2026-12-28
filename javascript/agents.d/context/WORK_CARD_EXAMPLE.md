# JMIN-123 — Show skipped phases in the inspector

This fictional example illustrates a delivery card. Replace the ID and scenario.

## Kind

Delivery

## Goal

Let someone reading a failed run tell which phases never ran.

## Flow

1. Setup fails before exercise begins.
2. The developer inspects the saved run and sees the setup error, skipped exercise
   and verification, and the actual cleanup result.

## Constraints and acceptance evidence

- Inspect a real saved run. Keep the original setup error and failing exit code.
- Contrast a skipped phase with a completed phase that rounds to zero milliseconds.
- Keep missing evidence distinct from an explicit skip.

## Plan

1. Reproduce the ambiguity with a CLI example.
2. Render the recorded phase status and verify the output and exit code.

## Execution log

- Record decisions and verification here as work proceeds.
