# MINT-13 — Tests as executable feature documentation

## Goal

Give skill authors a design objective for helping maintainers recognize the
feature decision they would change by accepting a new result.

## Flow

A reviewer sees a changed expectation, explains why the old outcome mattered
and distinguishes a lost feature, a deliberate revision and an incidental
change. See [the investigation](../work_completed/MINT-12-testing-practices.md#what-should-a-failure-ask-us-to-reconsider).

## Constraints and acceptance evidence

Keep product decisions with the team. Show why precise evidence can be worth
keeping and how a perfectly accurate expectation can hide the feature.
Check the objective against the original testing priorities. Examples can
illustrate the distinction. Their effect on readers remains unmeasured.

## Plan

1. Compare the existing skill design with the maintainer's account of test churn.
2. Write a linked design note. Review a useful change, a regression and a
   deliberate change of policy against its examples. Verify links.

## Execution log

- Read the skill, its design index and naming note, MINT-12 and the original
  essay. The essay treats fault detection as a prerequisite and describes
  maintaining intent through structural changes.
- Reviewed the feeding example. Reducing the meal's energy can leave the
  winner unchanged. Awarding the meal by proximity changes the winner and
  requires a decision about the rule. Compared replay drift with a new route
  through a gate to check that the advice preserves useful precision.
- Checked the essay against its local source. The reference report and
  filename search found no incoming links before archiving.
- On follow-up, RoB distinguished a valuable feature from incidental behavior.
  Preserved [his words](../../docs/design/testmints-skill/rob-log.md) separately.
  Revisited the author’s decision with two reasons for sorting a list. Checked
  that an expensive print interaction can still deserve direct evidence.

## Outcome

Added [Tests as executable feature documentation](../../docs/design/testmints-skill/feature-documentation.md)
to the skill design index. The note explains how to choose the feature a
failure should put up for discussion while preserving fault detection as a
requirement. Skill wording and empirical evaluation remain separate work.
