# MINT-9 — Leave development order and case selection to the team

## Goal

Authors using the [shared skill](../../skills/testmints/SKILL.md) can assess
whether their tests detect a plausible regression while following their own
development workflow and conventions for adding cases. Teams can supply
preferences through existing agent instructions. When those instructions
leave a consequential choice open, authors can see where the agent used
its own judgment.

## Flow

1. Compare two authors fixing the same bug. One observes a failing assertion
   before the fix. The other writes the test later and checks it against the
   previous revision. Both observe the same failure and the corrected result.
2. Review a proposed boundary case in a project that requires examples of
   documented limits and in one that favors a single representative example.
3. Supply one preference inline and the other through a linked testing
   guide. Compare what the case proves and how each preference affects
   the recommendation.
4. Repeat with only a naming preference, then with no testing guidance.
   Check how the agent explains its case selection in both reviews.

## Constraints and acceptance evidence

- Equally strong evidence should receive the same assessment in either
  development order. A test that only failed to compile against the old
  revision still leaves its behavioral assertion unproven.
- A reviewer can explain when a new example illustrates a documented
  promise even if the implementation already handles it. Preserve useful
  advice about recognizing redundant cases and speculative coverage.
- Use applicable instructions already supplied to the agent and follow
  relevant explicit links. Check the review trace for unnecessary discovery.
  No repository scan, special configuration file or platform-specific
  instruction filename should be needed to find preferences.
- With partial or absent guidance, apply any relevant preference and proceed
  with a concrete recommendation grounded in the behavior. When reasonable
  choices could produce materially different suites, explain the assumption
  and suggest documenting a preference for future reviews. Say what the
  available guidance left open. Avoid claiming the repository has no policy.
- Contrast a routine decision where the alternatives make no meaningful
  difference. The review should proceed without a warning or request for
  clarification.
- Preserve the logical order of operations that matters to a test, such as
  awaiting completion before inspecting the result. Keep this repository’s
  [local testing rules](../../AGENTS.md#testing) intact.

## Plan

1. Compare the current skill with its [design principles](../../docs/design/testmints-skill/README.md)
   and [case selection rationale](../../docs/design/testmints-skill/test-naming.md#representative-cases-and-when-to-add-tests).
   Identify where a technique or preference reads as a universal requirement.
2. Revise those passages to explain the evidence sought and when a technique
   helps. Retain clear recommendations where the behavior warrants them.
3. Document how teams supply preferences in the skill design notes. Use
   this repository’s [agent instructions](../../AGENTS.md#testing) and
   [linked guide](../context/TESTING.md) as an example.
4. Compare the paired examples, compilation failure and guidance variants.
   Record which instructions informed each recommendation, what the agent
   had to read and any remaining ambiguity. Verify links in the revised skill.

## Execution log

- The current regression guidance directs authors to reproduce the failure
  before changing the implementation. Case selection already allows explicit
  requirements and known regressions. Check where that wording helps before
  deciding what to change.
- Chose existing agent instructions as the way to supply team preferences.
  This bounds discovery while letting teams document only the decisions
  where consistency matters. Refine the threshold for flagging gaps using
  the contrasting reviews above.
- Design review after MINT-6. The naming section gives readers a question
  they can answer from the test and leaves spelling to the project. Try
  the same approach for regressions. “Which assertion fails with the bug
  present, and why?” works whether the fix came first or last. Contrast
  “before changing the implementation” with “await completion before
  checking the result.” Only the latter describes an ordering the test
  itself may depend on.
- The review advice treats “would require an implementation improvement”
  as a general reason to recommend a case. The design notes identify it
  as RoB’s preference. Try a documented limit that already works. Can the
  reviewer explain what the example would protect even in a project that
  would decline the extra case? Keep that explanation consistent when
  switching between projects and see whether the recommendation changes.

- Handoff from [MINT-7](../work_completed/MINT-7-caller-vocabulary.md).
  The guest lists give a familiar example if the skill needs one. Suppose
  the existing test already checks that each Alex gets one invitation.
  Would a separate test for two guests with the same name add evidence?
  Now change only the existing assertion to a total of two. Sending both
  invitations to one Alex would pass. A reviewer can explain that gap and
  strengthen the existing assertion under either team's conventions.
  Keep the full comparison of team policies on the card if a short
  question teaches the principle in the skill.

## Outcome

Open. Start with the writing and review advice under “Check that the
evidence can fail.”
