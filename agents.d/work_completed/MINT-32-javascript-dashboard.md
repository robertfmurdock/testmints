# MINT-32 — Include JavaScript in the dashboard test count

## Goal

Give dashboard readers one count for the whole TestMints build.

## Flow

Run check, collect Vitest results and read the root dashboard summary.

## Constraints and acceptance evidence

Compare each status in the root summary with the four included counts plus
the independent Vitest summary. A successful upload alone missed the omission.
Keep the separate JavaScript artifact available.

## Plan

Register Vitest JUnit output with the dashboard plugin and verify the totals.

## Execution log

- Master run 52335833857 uploaded 852 passes and 173 separate JavaScript passes.

- Ran `./gradlew :javascript:check dashboardTestSummary` on JDK 21.
  One npmCheck execution produced both reports. Named the XML vitest.junit.xml
  to avoid matching the separate Testspace upload glob.
- After a daemon stopped, reran `./gradlew check -q --console=plain --no-daemon`
  successfully. Compared total, passed, failed and skipped against the sum
  of all four build counts and the JavaScript JSON summary.

## Outcome

The root report counted 1,233 passes locally including all 173 JavaScript
tests exactly once. No failures or skips. Linux CI totals can differ by target.
