# MINT-6 — Recognize production design feedback in difficult tests

## Goal

Help a reviewer using the [shared skill](../../skills/testmints/SKILL.md)
explain when a passing test is hard to arrange, run or observe because
the production interface hides the decision under test.
See [issue #704](https://github.com/robertfmurdock/testmints/issues/704).

## Flow

1. Review a passing build test that waits for a scheduled progress update.
   The server rejects it and the build ends before another update is due.
2. Identify what the wait proves and why silence after rejection is
   ambiguous. The run may never have had another opportunity to report.
3. Describe how a caller could attempt another update and completion on
   that same rejected run. Explain which evidence still needs a real build.

## Constraints and acceptance evidence

- A useful review identifies the missing attempt and explains how directly
  exercising one run could expose extra requests. Shortening the wait alone
  would leave the same blind spot.
- Try the converse case where delivery of scheduled updates during a build
  is the promise. A direct call cannot establish that the scheduler is wired
  in. Preserve integration evidence for that interaction.
- Try a passing test with strong assertions but an expensive fixture, such
  as driving a UI to reach a pricing rule. Can the reviewer explain the cost
  even when no assertion is missing?
- Follow the [skill design](../../docs/design/testmints-skill/README.md#follow-test-difficulty-back-to-the-behavior).
  Leave production changes to the team. Keep the guidance useful across
  languages without requiring a particular architecture.

## Plan

1. Compare reviews of the examples using the current guidance on ownership
   and the narrowest interface. Record what the reviews miss.
2. Refine that guidance for cases where the useful interface is missing.
3. Revisit the examples and record what changed, including any unnecessary
   refactoring advice. Check the resulting skill as a whole for repetition.

## Execution log

- Read #704 and the current skill. It discusses choosing an interface and
  retaining integration evidence. The issue asks what to do when no existing
  interface lets a caller exercise the decision directly.

## Outcome

Open. Start with a review of the rejected run using the current skill.
