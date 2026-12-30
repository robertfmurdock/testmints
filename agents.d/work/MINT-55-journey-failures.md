# MINT-55 — Preserve the first useful failure in a browser journey

[Adoption report #711](https://github.com/robertfmurdock/testmints/issues/711)

## Goal

Help a reviewer decide when to keep an ordered journey intact and when
separate examples make each promise clearer without losing evidence.

## Flow

With storage denied, a map maker creates a map, sees a warning and
exports the same map as XML. Compare the original journey with a conversion
that captures warning text during exercise and checks it after export.
Make the warning wrong and have the download reject in the same run.

## Constraints and acceptance evidence

- Observe the first native failure and whether export started. A wrong
  warning should stop the ordered journey before download. With the right
  warning, expose a rejected download and catch incorrect XML on success.
  Keep the download action visible and check cleanup on failure.
- Compare separate warning and export examples. Can they prove the same
  map survived denied storage through export? Independent cases can show
  both failures but cannot establish their order in one session.
- Keep the original plain test if it expresses the contract best. Preserve
  the executor's skip-on-failure rule. Soft assertions inside verify cannot
  recover an observation when verify never runs.

## Plan

1. Run the competing examples with controlled faults and compare what a
   reader can diagnose. Account for every original assertion.
2. Record a recommendation with the executable example. Check whether
   [existing guidance](../../skills/testmints/SKILL.md#find-the-behavior-and-its-owner)
   suffices before proposing a change. Use the report's short synchronous
   movement test and missed vertical paste error as review checks. Extra
   callbacks earn their place only if they help, and a horizontal check
   alone cannot establish grid alignment.

## Execution log

- 2026-12-30 — The [executor](../../javascript/src/core.ts) skips verify
  after exercise rejects. Deferring the warning assertion until verify
  explains the lost diagnostic. The reported conversion needs comparison
  with the original before recommending a pattern.

## Outcome

Pending the failure comparison.
