# Working in Testmints

Read [the package conventions](docs/project-philosophy.md) before making a design, API, or test-suite
decision.

[RoB’s log](docs/rob-log.md) preserves the comments behind some of that guidance. Read the relevant
entries before revising it. When RoB gives or changes lasting direction, append a dated entry that
quotes the words verbatim, with context and interpretation kept separate. Update the guidance
to match and link the two, or note what remains open. Leave out routine requests.

Run `npm run check` before declaring changes to code, tests, or build configuration complete.
For reviews, planning, and prose-only edits, run checks when they help answer the task.

## Executable examples

Follow the [root testing instructions](../AGENTS.md#testing) and the
[shared testing guide](../agents.d/context/TESTING.md) for examples and
work card acceptance evidence. Mark [known limits](docs/project-philosophy.md#show-known-limits-where-they-matter)
where a reader will see them. For behavior shared with Kotlin, compare
[lifecycle ownership](../agents.d/context/LIBRARY_DESIGN.md#lifecycle-ownership).
If an example exposes a gap in the skill, describe it for upstream review.

## Work cards

Use the [root MINT queue](../AGENTS.md#work-cards) for all new work.
From this directory, `npm run cards -- explain JMIN-1` and
`npm run cards -- list --status archived` look up historical decisions.
