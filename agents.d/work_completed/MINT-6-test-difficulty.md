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
- Baseline review with the tracked skill. Removing the rejection check for
  later updates could leave the test green because the build ends before
  the next tick. The advice to isolate the condition helps spot that gap.
  For scheduled delivery, the existing integration guidance already keeps
  the build in the test. For pricing, an exact total can catch a wrong
  discount even if every case requires navigating checkout. Choosing the
  narrowest available interface still leaves the reviewer at the UI when
  it's the only entry point.
- Added a question about the cost of each phase alongside interface choice.
  On review, the rejected run now has two explicit opportunities to send
  another request. After both actions settle, the server's request history
  should still end with the rejected update. Removing either rejection
  check would expose an extra request. A shorter wait supplies no attempt.
- Conversely, disconnecting the scheduler would leave direct calls working.
  Keep a build running through a scheduled tick and observe the resulting
  request. That wait earns its place.
- For pricing, a caller could supply a basket and discount, request a quote
  and check the total without navigating checkout for each rule. Keep UI
  evidence that checkout displays the quoted price. The cost is real even
  with a correct assertion. None of these reviews requires an extraction.
- Reviewed the whole skill for overlap. Kept the design question with
  ownership and left the failure checks focused on assertion strength.
  Ran the JDK 21 wrapper reports for listing, explaining and finding
  references to MINT-6. No incoming links or filename references found.
- On a second pass, gave four independent reviewers the same four passing
  test sketches. Each saw one version of the skill and no card or comparison
  criteria. The original prompted a timesheet setup helper and a possible
  future extraction. The first revision elicited concrete pay inputs and
  outputs and a retry attempt on the same revoked subscription.
- A shorter draft with only the pricing example kept the pay advice but
  its reviewer suggested inspecting scheduled work if the job ended early.
  That could miss a request sent during completion. Kept pricing under
  “What does the hard part prove?” and moved the rejected run to the
  evidence section. The final skill is 25 words longer than the original.
- The final reviewer kept all overtime checks until a direct quote is
  available, then retained the 41-hour payslip case. They described both
  retry and completion on the same revoked subscription and kept a job
  check for eligible retries. All four reviewers preserved two live editors
  for automatic updates and reused an existing fee formatter for locale
  cases while retaining receipt evidence. One review per version illustrates
  the advice each produced, with no measure of repeatability.

## Outcome

The shared skill now shows how to describe a missing way to exercise a
decision and distinguish it from the interaction a real build must prove.
Checked the three card scenarios and compared independent reviews of four
additional scenarios. No production or test code changed.
