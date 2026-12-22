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

- Baseline `196a7854` prioritized detecting a broken contract but assumed
  the reader knew which contract mattered. The revised opening asks for
  evidence of the motivation. Alphabetical output alone still leaves it open.
- Tried the design examples against both readings. The old name check could
  flag an unclear energy assertion. The new contest gives hunger and proximity
  different winners. Changing nutrition leaves that winner intact. Keep an
  exact gain separately if nutrition matters. A new route can still prove
  passage, but accepting replay drift loses fidelity. Identical stationary
  runs exposed the need to check movement too.
- The old checkout example reduced fixture cost while keeping the same price.
  Refresh stability can justify dropping a particular sort order altogether.
  In contrast, a correct sorted list can still lose a guest during printing,
  so the page boundary earns an integrated example.
- Kept separate timeout and recovery checks for abort and successful polling.
  Restarting observation after unmount could hide a stray request. Likewise,
  splitting reporter and job observations loses their ordering. Checked
  `AsyncMintsTest.kt` lines 824–856. The flag also admits a missing callback,
  and a second callback can overwrite an early one. The guide distinguishes
  evidence for occurrence, ordering and count without adding a count promise.
- Gradle initially failed on a file lock. Used the root wrapper with JDK 21
  and `--no-daemon` for the card reports. The reference report and filename
  search found no incoming links.
- Checked local links and anchors and ran `git diff --check`. Active, archived
  and outcome reports confirmed the move.

- Revisited the whole skill against RoB’s 9/10 minimum. Led with the feature,
  connected routine expectation updates to lost trust, and used the same
  journey for passage and replay. Kept the publisher example for the boundary
  decision and cut the separate serializer illustration. Rechecked local links,
  anchors and whitespace.
- On whole-skill review, carried overlapping guests through the phases,
  naming, async observation and case selection. Passing both lists leaves
  deduplication to the service. A set hides extra sends and a count hides
  misdelivery. An early match can miss a late duplicate. A previewed conflict
  cannot prove retry safety, so the example now checks the actual retry.
  Rechecked the MINT-9 and MINT-10 decisions and incoming skill anchors.

## Outcome

Revised the shared skill and applied it to async reporting in the local guide.
The examples exercise the advice without prescribing development order.
Whether readers make better decisions with it remains unmeasured.
