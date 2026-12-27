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

When available, use the `$testmints` skill when designing, writing, reviewing, or refactoring
tests and when defining acceptance evidence for work cards. Apply it while choosing the
scenario and again when checking which assertion would catch a plausible regression.

Our tests should demonstrate the practices we recommend to callers. If a real example
exposes a gap in the skill, describe the example and the missing guidance for upstream review.

Before declaring a change complete, [read the affected suite in order](docs/project-philosophy.md#review-tests-as-documentation)
as someone discovering the feature and assess both what the examples teach and what they prove.

## Work cards

Track reviewed work in Git with [Work Cards](https://github.com/robertfmurdock/ze-great-tools).
GitHub issues are proposals. Add a card when the team selects a deliverable and link
the source discussion. Use the [Work Cards skill](.agents/skills/work-cards/SKILL.md)
with `npm run cards --` in place of `work-cards` (Node 23+).

- Run `npm run cards -- list` for active work and `npm run cards -- explain JMIN-1` for one card.
- Set **Kind** to `Delivery` for a selected behavior or `Investigation` for a question.
  An investigation closes with a working example and a recorded decision, even when
  existing tools suffice. Filter with `npm run cards -- list --filter-field kind --filter-value Investigation`.
- Start with the smallest useful scenario. Name a plausible mistake the example would catch
  and record how you verified that it catches it.
- Use `npm run cards -- next` and `npm run cards -- example` before writing
  `agents.d/work/JMIN-<number>-<slug>.md`. The suggested ID is not reserved.
- Record decisions and verification in the execution log. When delivered, check
  `npm run cards -- references JMIN-1` with the actual ID, move the file to
  `agents.d/work_completed/` and update affected links. List completed work with
  `npm run cards -- list --status archived`.
