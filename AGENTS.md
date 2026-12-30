# Repository guidance

Follow the links that match the task. Keep each convention in one place.
Cards and investigation logs preserve decisions and evidence. Check current
code before relying on them for present behavior.

TestMints has a playful history. Preserve the personality of examples when
refactoring. A memorable name or a little humor is welcome when it helps
someone enjoy or remember the point.

- For production code, lifecycle semantics, DSLs and API changes, read
  [library design](agents.d/context/LIBRARY_DESIGN.md).
- For validation, build logic, dependencies, tooling, CI or publication, read
  [Gradle and verification](agents.d/context/GRADLE.md).
- When reviewing or revising the TestMints skill or testing guidance, read
  the [design notes](docs/design/testmints-skill/README.md) and relevant
  entries in [RoB’s log](docs/design/testmints-skill/rob-log.md).
  When RoB gives or revises lasting direction on testing, append a dated
  entry quoting his words verbatim. Keep context and interpretation separate
  from the quote. Link the resulting guidance or note what remains open.
- For documentation, verify changed links and anchors, check examples against
  the supported API and follow the surrounding style. Omit counts that change
  as the project grows unless the number matters to the reader. Keep repository
  process in this file and `agents.d/`. The distributed skill, README and user
  guides have their own audiences. Change them only when the task includes them.

# Work cards

When leading agents through assigned work, follow the
[coaching guide](agents.d/context/COACHING.md).

For JavaScript work, also read [the package guidance](javascript/AGENTS.md).
Use the root MINT queue. Run `./gradlew :javascript:check` for
the focused suite and follow the [npm release guide](javascript/docs/publishing.md).

For substantive work, use the [Work Cards skill](.agents/skills/work-cards/SKILL.md)
and [checklist](agents.d/context/WORK_CHECKLIST.md). Run `./gradlew listWorkCards -q`
from the root. Resume a matching card from its execution log or request a new ID
with `./gradlew nextWorkCardId --prefix=MINT -q`. Routine automated updates and
trivial edits can skip a card.

# Testing

When changing behavior or writing, reviewing or refactoring tests, use the
[TestMints skill](skills/testmints/SKILL.md) and [testing guide](agents.d/context/TESTING.md).
Apply the [shared review standard](agents.d/context/TESTING.md#the-bar-is-9-out-of-10)
to every suite. Keep runner-specific decisions in the relevant package guidance.
Use the tracked skill as the reference when an installed copy differs.
Use TestMints to test TestMints.

## Test naming

Default to naming the distinguishing input or starting condition first, then the observable outcome. Prefer `whenExerciseReturnsNullItStillRunsVerify` for the case where a null result is what sets the test apart.

Read the name together with its enclosing class, suite, or case table. If that context already gives the condition, let the method name describe the outcome. Omit details common to neighboring cases when the context makes them clear. Lead with the outcome when no particular input or starting condition distinguishes the case, such as when checking that the exercise result is passed to verify.

## Adding test cases

Add a test case when it exposes a distinct way the implementation can violate the intended behavior and would require an implementation improvement to pass. A representative case can illustrate a simple rule. Avoid adding cases solely to increase coverage.

# Dependency override cleanup

When updating Kotlin or refreshing its Kotlin/JS test dependencies, review the temporary security overrides. The [Dependabot remediation log](DEPENDABOT_REMEDIATION_LOG.md#removing-the-temporary-overrides) lists their locations, the conditions for removal, and the verification commands.
