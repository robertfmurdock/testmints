# MINT-10 — Keep the caller’s decision visible when narrowing a test

## Goal

A reviewer using the [TestMints skill](../../skills/testmints/SKILL.md#find-the-behavior-and-its-owner)
can tell when a faster test still catches the same fault but hides why the
outcome matters to the caller. See [#708](https://github.com/robertfmurdock/testmints/issues/708).

## Flow

1. A release owner retries an interrupted upload. A completed version already
   exists with different contents. The publisher should report a conflict
   and leave the completed artifact untouched.
2. Compare the publication test with a test that checks only a hash mismatch.
   Even if both catch a broken comparison, what tells the reader whether
   the publisher should overwrite, reuse or report a conflict?
3. Consider a test that asks the publisher for its decision directly. Explain
   which evidence still requires observing the actual retry.

## Constraints and acceptance evidence

Keep the guidance useful across languages. Leave production design choices
to the team. A reviewer may keep a clearer higher-level test.

Check whether the revised guidance helps a reviewer distinguish three cases.

- A direct conflict result expresses the decision clearly. Prefer that
  interface for testing the rule when it already exists.
- A hash mismatch leaves the response implicit. Question what the interface
  communicates even when the test is easy to run and catches the same fault.
- A correct conflict result alone cannot detect a write made before returning
  it. Keep evidence that the completed artifact survived the retry unchanged.

## Plan

1. Compare the three readings above against the current skill. Try a short
   revision beside the advice to use the narrowest interface.
2. Review the same examples with the revision. Record what changed, check
   for repetition with the design and vocabulary guidance, and verify links.

## Execution log

- Reviewed [MINT-6](../work_completed/MINT-6-test-difficulty.md) and
  [MINT-7](../work_completed/MINT-7-caller-vocabulary.md) against the skill.
  The remaining question concerns an existing, easy-to-use interface that
  obscures the feature. Next, compare the retry examples before editing.
- The serializer example distinguished generation from delivery. It left
  open how to choose between two tests that catch the same comparison bug.
  Added a question about caller expectations beside the interface advice.
- Read the retry example against all three cases. A mismatch leaves every
  response possible. A direct conflict assertion catches a decision to reuse
  the artifact. Only checking the contents after retry catches an overwrite
  followed by the expected conflict. The adjacent design and vocabulary
  advice still covers difficult setup and naming separately.
- `findWorkCardReferences --card=MINT-10` and a filename search found no
  incoming links. Used JDK 21 and a temporary Gradle project cache after
  the default cache lock failed.

- On review, the first revision left the design question implicit. Added
  [Can you still see the decision?](../../skills/testmints/SKILL.md#can-you-still-see-the-decision)
  to show why all three publisher responses pass the same mismatch test
  and how to raise the question without prescribing an API. Rechecked the
  three cases, local links and anchors, and `git diff --check`.

## Outcome

Reviewers can now choose a direct decision test or keep the clearer retry
test while preserving evidence that the published artifact survived.
