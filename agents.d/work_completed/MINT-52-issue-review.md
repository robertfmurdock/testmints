# MINT-52 — Review adoption feedback and archived JavaScript issues

## Goal

Help maintainers decide which open requests still warrant work after the migration.

## Flow

Follow a team adding one mint to an existing Node suite, then a suite
owner using saved evidence to explain a slow run.

## Constraints and acceptance evidence

Check current source and examples against the caller's question. An open
issue can outlive delivery. This review did not rerun historical experiments,
verify registry contents or change GitHub issue state.

## Plan

Read both queues and comments, check prior decisions, and separate work
that would still be useful if every other proposal were dropped.

## Execution log

- 2026-12-30 — GitHub returned two open issues here and five in the
  archive. The sole comment pointed to MINT-10. The root list showed
  MINT-29 and MINT-30. Checked the tracked skill, package, executor,
  release consumer and saved-run examples. Requested MINT-52 with the wrapper.

## Outcome

- [#708](https://github.com/robertfmurdock/testmints/issues/708) is ready
  for maintainer closure. [MINT-10](MINT-10-feature-intent.md) and the
  [current skill](../../skills/testmints/SKILL.md#can-you-still-see-the-decision)
  distinguish unequal hashes, a conflict decision and an actual retry that
  leaves the original contents intact. Another rule would repeat the example.
- [JS #55](https://github.com/robertfmurdock/testmints-js/issues/55)
  has a [typed reader](../../javascript/src/node.ts) and a
  [ranking query](../../javascript/examples/rank.mts) that rejects incomplete runs.
- [JS #56](https://github.com/robertfmurdock/testmints-js/issues/56)
  has [resource costs](../../javascript/agents.d/work_completed/JMIN-3-resource-costs.md).
  The [summary](../../javascript/src/run-summary.ts) also attributes shared
  resources to their preparation so each consumer needn't count them again.
- [JS #57](https://github.com/robertfmurdock/testmints-js/issues/57)
  has a [Playwright example](../../javascript/examples/activity/README.md)
  distinguishing missing observations from zero renders. Keep application
  metrics in the fixture.
- [JS #58](https://github.com/robertfmurdock/testmints-js/issues/58)
  has an [offline comparison](../../javascript/examples/compare.mts)
  that separates workload changes and leaves elapsed time unknown.
  A CLI and timing budgets are unnecessary for that question.
- [JS #59](https://github.com/robertfmurdock/testmints-js/issues/59)
  remains with [MINT-29](../work/MINT-29-operation-timings.md).
  Phase counters alone cannot identify calls to the same helper across phases.
- For [#711](https://github.com/robertfmurdock/testmints/issues/711),
  prioritize [installation](../work/MINT-53-runner-peers.md) because it can
  affect a suite before its first mint. Independently try a
  [Node recipe](../work/MINT-54-node-test.md) and review
  [failure order](../work/MINT-55-journey-failures.md). The reported
  timings do not justify performance work.
