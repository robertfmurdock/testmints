# MINT-14 — Help reviewers recognize the feature behind an expectation

## Goal

Readers of the [shared skill](../../skills/testmints/SKILL.md) can explain why
an outcome matters and how to preserve it through an implementation change.
Give TestMints contributors one local application in the [testing guide](../context/TESTING.md).

## Flow

1. A reviewer encounters a changed result. Recover the intended feature from
   the example and explain what accepting the new result would mean.
2. Decide whether to adjust the example, repair the implementation or raise
   a change of feature intent with the team. State what evidence must survive.
3. When considering splitting a scenario, identify any relationship a reader
   would have to reconstruct or an observer would need to witness continuously.

## Constraints and acceptance evidence

Apply the [design objective](../../docs/design/testmints-skill/feature-documentation.md).
When a test feels expensive, try a case where the motivation only justifies
a narrower promise and one where the real interaction earns its cost.
Check that the advice leaves unknown motivations open. See
[RoB’s original comments](../../docs/design/testmints-skill/rob-log.md#2026-12-22--what-makes-a-feature-valuable).
Try a perfectly named but puzzling expectation, an exact value worth keeping
and a case where a change in strategy preserves the goal. Compare a sequence
that should stay together with independent transitions. Verify that the
recommendations preserve distinct failure evidence. Record counterexamples.
These reviews exercise the wording. They cannot measure its effect on readers.

## Plan

1. Save the baseline revision or text for later comparison. Review the opening,
   phase boundaries, verification and case selection. Consolidate overlapping
   advice and preserve the team's freedom to choose development order.
2. Try the revision on existing examples. Keep portable advice in the skill.
   Use a real TestMints example to show the local tradeoff in the guide.
3. Check examples, links and anchors. Record the before and after judgments
   and any unresolved design questions.

## Execution log

- Scoped from [MINT-12](../work_completed/MINT-12-testing-practices.md).
  Start by comparing the opening priorities with the design note.

## Outcome

Open.
