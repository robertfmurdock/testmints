# MINT-2 — Review guidance from ze-great-tools

## Goal

Recommend which agent instructions fit TestMints and which to leave behind.

## Flow

Compare the sibling repository's instructions with local practices and build wiring.

## Constraints and acceptance evidence

Give concrete reasons and local examples. Leave policy changes for a separate decision.

## Plan

Review the entry points, task-specific guidance, verification and release boundaries.

## Execution log

- Found no active card with `./gradlew listWorkCards -q`. Requested MINT-2 with `./gradlew nextWorkCardId --prefix=MINT -q`.
- Checked the four included builds and root check dependencies.
- Compared the sibling context index, testing, tool design, style, Gradle, documentation, refactor and card guidance with the local skill, lifecycle decisions, platform convention, BOM and Linux workflow.

## Outcome

Recommendation only. Use [AGENTS.md](../../AGENTS.md) as the short task index.
Link the [local skill](../../skills/testmints/SKILL.md) for test work and keep
local case selection. For lifecycle changes, check ownership, failure ordering
and standard/async differences against current code. The
[lifecycle log](../../LIFECYCLE_HARDENING_LOG.md) gives historical context.

Start with affected suites, then run the [root check](../../build.gradle.kts)
for behavior or build changes. Report which [targets](../../convention-plugins/src/main/kotlin/com/zegreatrob/testmints/plugins/platforms.gradle.kts)
actually ran. The [Linux workflow](../../.github/workflows/main.yml) separates
assembly and checks from release. Review caller compatibility and
[BOM coverage](../../libraries/testmints-bom/build.gradle.kts) for publication changes.

Keep the six headings. For defects explain the escape and the assertion that
now catches it. Review the combined change before archiving. Skip Tools-specific
distribution, dogfooding logs, mandatory IDE steps and per-test commit rules.
Only card reports were run for this guidance review. No policy changed.
