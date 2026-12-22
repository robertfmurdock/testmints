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

- Compared the tracked skill with the design notes and local rules. Moved
  the emphasis to what fails and what a case adds. Kept the exercise phase’s
  completion requirement and left the local instructions and guide unchanged.
- Walked through the following reviews on paper. Each used the revised skill
  and only the stated project guidance for preferences. These are examples
  of applying the text, not independent agent runs.
  - With both invitations delivered to one Alex, the per-address check
    expects one and sees two at that address. The same failure observed
    before fixing delivery or on the buggy revision afterward, plus a pass
    with the fix, establishes the same detection. A missing delivery API
    prevents compilation and leaves detection unverified. A total of two
    passes with the bug. Strengthen that check under either policy.
  - Suppose lists of up to 50 guests are allowed, 20 is tested and 50
    already works. Changing the guard from `size > 50` to `size >= 50`
    would reject 50 while accepting 20. With an inline rule requiring
    documented limits, add the 50-guest success case. With instructions
    linking to a guide favoring one representative valid size, read that
    guide and keep 20 alone, acknowledging the missed equality error.
  - With only an input-first naming rule, suggest
    `whenListHas50GuestsItAcceptsTheList`. With no supplied guidance,
    make the same recommendation to add 50. In both reviews the available
    instructions leave case selection open. Assume documented limits merit
    examples because equality is easy to lose, and suggest recording whether
    to do this across the suite. Neither review needs a policy search.
    Choosing 19 or 20 as an ordinary valid size changes no evidence here.
    Keep 20 without comment.
- JDK 21 card reports and a filename search found no incoming references.
- Verified local links and anchors in all three files and HTTP 200 for both
  skill articles. `git diff --check` passed. The JDK 21 wrapper reports
  listed MINT-9 only in the archive and returned its Outcome.

- Follow-up editorial pass. Kept preferences out of the introduction and
  worked through three choices with the same guests. Strengthen an assertion,
  replace an arbitrary input with a limit, or keep both when the original
  protects another promise. Evaluated both rejection predicates at 20 and 50.
  Only 50 distinguishes them.
- Independent reviews used fictional projects. For uploads of 1–100 bytes,
  an inline endpoint rule led to two success examples. A linked guide asking
  for one example per class led to replacing 32 with 100 and acknowledging
  the missed lower limit. Reviewers reported only the scenario, skill and
  supplied instructions, including the guide when linked. A parser review
  credited identical leading-zero failures equally in both development
  orders and identified a compile-only failure as inconclusive.
- The first naming-only review explained validator ownership but missed the
  open policy choice. The unguided review omitted where to record it. After
  revising the team section, fresh reviews identified the gap, recommended
  testing independent endpoints and suggested documenting the preference.
  The unguided reviewer chose 2002 for a smoke test without a policy detour.
  These are sample responses, not a guarantee of consistent agent behavior.

- Final wording check with 15 renderers produced 30 success examples under
  naming-only guidance and 15 under the linked representative-case rule.
  This reviewer also read the checkout’s required testing guide and explicitly
  excluded it from the fictional consumers’ policies. The isolated reviews
  above better represent the resources needed outside this repository.

## Outcome

The shared skill now assesses regression evidence independently of development
order and separates what an example protects from whether a team would add it.
The design notes show how to supply inline and linked preferences.
