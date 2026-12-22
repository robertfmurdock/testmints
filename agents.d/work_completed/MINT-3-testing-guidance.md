# MINT-3 — Make testing judgment explicit in TestMints

## Goal

Help contributors design and review tests that demonstrate a contract to a reader and catch its loss.

## Flow

Route testing work from AGENTS.md to the existing shared skill.

## Constraints and acceptance evidence

Limit changes to repository guidance and process records.

## Plan

Identify contrasting failure modes and write review guidance.

## Execution log

- Found no active card and requested MINT-3. The installed and tracked TestMints skill files match.
- Temporarily omitted exerciseFinish and teardownStart in async Setup. Both selected JVM tests passed because their flags already held the expected value. Recording nullable observations made both fail with null. Restored both calls and reran green.
- Checked the self-testing concern in standard Setup. Skipping verify only for null results failed whenExerciseReturnsNullItStillRunsVerify. Skipping every verify made that test pass. Restored Setup and reran the standard JVM suite.
- Checked relative links, the example sources and git diff whitespace. The standard, async and minassert JVM suites, async JS and Wasm Node suites and root check passed. Kotlin/Native emitted cache warnings.

- The maintainer narrowed the session to repository guidance and process. Reverted the skill, test and README changes and removed the public guide. The test results above describe the earlier experiment.

## Outcome

[Testing guidance](../../AGENTS.md#testing) uses TestMints for its own tests.
The two async scenarios still have the original callback blind spot. No test,
skill, public documentation or production changes remain.
