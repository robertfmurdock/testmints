# Working in Testmints

Read [the project philosophy](docs/project-philosophy.md) before making a design, API, or test-suite
decision. It is the short source of truth for the project’s values and working agreement.

[RoB’s log](docs/rob-log.md) preserves the comments behind some of that guidance. Read the relevant
entries before revising it. When RoB gives or changes lasting direction, append a dated entry that
quotes the words verbatim, with context and interpretation kept separate. Update the philosophy
to match and link the two, or note what remains open. Leave out routine requests.

Run `npm run check` before declaring changes to code, tests, or build configuration complete.
For reviews, planning, and prose-only edits, run checks when they help answer the task.

## Executable examples

Use the [tracked TestMints skill](../skills/testmints/SKILL.md) and
[testing guide](../agents.d/context/TESTING.md) when designing or reviewing examples and defining
acceptance evidence for work cards. Check which assertion would catch a plausible regression.
For behavior shared with Kotlin, compare the [lifecycle examples](../agents.d/context/LIBRARY_DESIGN.md#lifecycle-ownership).

Our tests should demonstrate the practices we recommend to callers. If a real example
exposes a gap in the skill, describe the example and the missing guidance for upstream review.

Before declaring a change complete, [read the affected suite in order](docs/project-philosophy.md#review-tests-as-documentation)
as someone discovering the feature and assess both what the examples teach and what they prove.

## Work cards

Use the [root MINT queue](../AGENTS.md#work-cards) for all new work.
From this directory, `npm run cards -- explain JMIN-1` and
`npm run cards -- list --status archived` look up historical decisions.
