# MINT-7 — Express test scenarios in the caller’s vocabulary

## Goal

Help authors and reviewers using the [shared skill](../../skills/testmints/SKILL.md)
make the decisive relationships in a scenario visible to the next reader
while preserving or strengthening the evidence.
See [issue #707](https://github.com/robertfmurdock/testmints/issues/707).

## Flow

1. Describe an archive selected by both project and publication routes.
   An included build produces a distinct archive with the same filename.
2. Follow those roles through one fingerprinting operation. A reader should
   see which archive is shared and which producer belongs to each build.
3. Check that each producer appears exactly once and each build gets advice
   once. Compare what a reader learns from a total warning count.

## Constraints and acceptance evidence

- Try both writing from the scenario and reviewing a passing test built
  around filenames and string operations. A reader should be able to recover
  the overlap, action and expected findings from either resulting test.
- Show why two pieces of advice in one build and none in the other fail.
  Check that a duplicated producer or a lost same-name producer is visible,
  while changing task order has no effect. If helpers are used, inspect how
  they retain multiplicity and check for unexpected findings.
- Contrast a simple case where a direct assertion already expresses the
  rule. A helper, a preliminary sketch and a second implementation are
  optional techniques. Respect the [author’s choice of workflow](../../docs/design/testmints-skill/README.md#leave-the-development-order-to-the-team).

## Plan

1. Evaluate the existing guidance on meaningful values and stable assertions
   against the archive example. Separate naming improvements from stronger
   assertions so their effects are clear.
2. Refine the language-independent guidance. Decide how much of the example
   a reader needs in the skill and keep the remaining evidence on this card.
3. Compare the resulting scenarios for readability and the specific mistakes
   they catch. Review the complete skill for clarity and unnecessary steps.

## Execution log

- Read #707 and the current skill. Reusing a filename through the phases
  can still hide the distinction between producer identity and archive name.
- Design review after MINT-6. The phase guidance explains how to carry
  values through a test. It says less about how a reader can tell which
  relationships matter. Try the skill’s two-way naming check here. Hide
  the test name and ask a reader why two routes should count once while
  two identical filenames should count twice. Can they answer from the
  setup and assertions without tracing string operations through a helper?
  Conversely, given only the name, what evidence would they expect?
  Check separately which assertion would catch a lost producer masked
  by a duplicate. Clearer fixture names alone cannot fix a weak count.

## Outcome

Open. Start by tracing the producer identities through the example in #707.
