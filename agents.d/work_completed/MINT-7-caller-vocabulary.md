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

### Writing from the scenario

“Overlapping routes report each producer once and give advice once per
build” predicts two checks. The same filename makes it possible to spot
deduplication by filename. In this pseudocode each archive carries its
build and producing task.

```text
projectOnly = archive(main, "jar", "app.jar")
publicationOnly = archive(main, "sourcesJar", "sources.jar")
shared = archive(main, "bundle", "lib.jar")
includedProducer = archive(":libraries", "bundle", "lib.jar")

findings = fingerprint(
    projects = [projectOnly, shared, includedProducer],
    publications = [publicationOnly, shared]
)

expect findings.producersByBuild == {
    main: counts([projectOnly, publicationOnly, shared]),
    ":libraries": counts([includedProducer])
}
expect findings.adviceCounts == {main: 1, ":libraries": 1}
```

Group every producer finding by build and count occurrences by producing
task within each group. Count every advice occurrence by build. Compare
the whole maps, including any extra keys. No set conversion or filtering
to expected builds. The repeated reference in the inputs and single
occurrence in the expectation show the overlap even with the name hidden.

### Reviewing a passing test

In #707, counting warnings ending in the advice text loses the recipient.
Naming the archives as above makes the inputs readable but leaves that
assertion just as weak. Keeping the same inputs and call, a direct rewrite
can compare two lists in any order, retaining repetitions.

```text
expect findings.producers inAnyOrderExactly [
    (main, projectOnly), (main, publicationOnly), (main, shared),
    (":libraries", includedProducer)
]
expect findings.adviceRecipients inAnyOrderExactly [main, ":libraries"]
```

The pairs show ownership directly. Grouping makes each build’s full
inventory easier to scan. Either version reveals a missing included
producer even if a second main bundle keeps the total unchanged. For a
single resource, checking its close count equals one already expresses
the rule without grouping.

- Ran a temporary Python comparison of sorted lists and grouped frequency
  maps on synthetic findings. Both accepted all 48 producer and advice
  orderings. Both rejected advice twice in main, a repeated shared producer,
  a missing included producer, its replacement by a second shared producer,
  an extra producer in another build and advice in an extra build. The
  advice total alone passed the first five. This checks the comparisons
  only. It does not exercise a warning parser or fingerprinting plugin.
- Reviewed the complete skill against the design note. Kept the example
  language-independent and left the choice of sketch, rewrite and helpers
  to the author.
- Verified the local links and design heading. On JDK 21, Gradle found no
  incoming card links and confirmed the move in the active and archived
  lists and the Outcome report. A filename search found no references.

- Revisited how the guidance transfers beyond archives. In
  [CloseableContextTest](../../libraries/standard/src/commonTest/kotlin/com/zegreatrob/testmints/CloseableContextTest.kt),
  `reportsCloseFailureAlongsideExerciseFailure` names each failure for
  its source. Swapping the failures would preserve a count of two but
  fail the map comparison. In `closesContextWhenAdditionalSetupThrows`,
  the direct close count already proves the single cleanup obligation.
  Added questions about identity and substitution to the skill so readers
  can apply these checks without copying the archive fixture.
- Replaced the build example in the shared skill with overlapping guest
  lists. Two guests named Alex have distinct addresses. Comparing the
  complete recipient list in any order catches both a second delivery
  replacing a missing one and an extra delivery to an expected recipient.
  Kept the original archive comparison here for issue #707.

## Outcome

The shared skill now connects caller vocabulary to visible relationships
and checks what a clearer version would still catch. The worked examples
and comparison evidence stay on this card.
