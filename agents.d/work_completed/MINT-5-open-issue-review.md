# MINT-5 — Review open issues against TestMints priorities

## Goal

Help maintainers decide which proposals advance the testing philosophy and
which publication guarantees warrant separate work.

## Flow

Read a passing test as a future maintainer. Ask what mistake it catches and
how much the reader must infer. For Action Mint, follow a consumer applying
the plugin by ID through dependency selection.

## Constraints and acceptance evidence

Compare the [shared skill](../../skills/testmints/SKILL.md) with the
[local guide](../context/TESTING.md) and check the publication claims against
source. Issue reports describe experiments that this review did not rerun.

## Plan

Check all open issues, identify overlap with existing guidance and distinguish
the requested outcomes from suggested implementations.

## Execution log

- GitHub returned three open issues and no comments. The active card list
  was empty. Requested MINT-5 and checked the full card list.
- Read both essays linked from the skill. Checked the local guide and
  [prior review](MINT-3-testing-guidance.md) for scope.
- Traced the [plugin](../../plugins/action-mint-plugin/src/main/kotlin/com/zegreatrob/testmints/action-mint.gradle.kts),
  [version template input](../../convention-plugins/src/main/kotlin/com/zegreatrob/testmints/plugins/published-gradle-plugin.gradle.kts),
  [BOM](../../libraries/testmints-bom/build.gradle.kts) and
  [composite consumer](../../plugins-test/settings.gradle.kts).

## Outcome

Recommend one concise skill revision with two independent review questions.

- [704](https://github.com/robertfmurdock/testmints/issues/704) asks what a
  difficult fixture proves. A rejected run needs another attempted update
  to demonstrate suppression. Retain separate evidence for scheduling.
- [707](https://github.com/robertfmurdock/testmints/issues/707) asks what a
  reader can infer. Name the shared archive before setup and compare exact
  per-build findings after the test passes. Preserve duplicate observations.
  A total of two warnings can hide a missing build.

Treat [706](https://github.com/robertfmurdock/testmints/issues/706) separately.
The plugin uses one release version for all four modules. A composite build
cannot establish marker metadata discoverability. Check published metadata
and independent consumer resolution separately, including processor isolation
and compatibility with the existing BOM. Keep the choice of platform open.

These are recommendations. No issue disposition or implementation changed.
