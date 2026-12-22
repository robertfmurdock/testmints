# MINT-12 — What can neighboring test suites teach TestMints?

## Goal

Help reviewers decide which ideas deserve a trial in the shared skill and
which belong in repository guidance. Leave adoption open.

## Flow

A reviewer can revisit a concrete test, predict a mistake it catches and
compare the cost and clarity of taking that approach elsewhere.

## Constraints and acceptance evidence

Read-only sampling across local checkouts. Record revisions and searchable
examples. Static inspection can explain assertion design but cannot establish
runtime reliability or how often a team follows its guidance.

## Plan

1. Inventory tracked tests and guides. Select contrasting languages and boundaries.
2. Compare examples to the skill and local guide. Record delights and review questions.

## Execution log

- Listed active cards (none) and requested MINT-12. Used JDK 21 with a
  temporary project cache after the default Gradle file lock failed.
- Scanned tracked names across 81 immediate ~/git children with a .git entry.
  Used Test/Spec filename suffixes and testing guides for discovery only.
  This misses unconventional names and includes some support code.

- Compared nine checkouts including TestMints. Verified test paths with
  git ls-tree at each recorded revision and checked all three local anchors.
  listWorkCards --card-status=all showed one MINT-12. The reference report
  and filename search found no incoming links. Used --no-daemon after a
  reused Gradle daemon lost access to the project.

- Follow-up on divergent practices. Checked dashboard and Squishy history.
  I initially stopped at the dashboard experiment directory and missed the
  results in docs/logs. Revised the proposal after reading the retrospective.

## Outcome

The most useful question I found was **what could make both sides agree
while the feature is broken?** Sometimes yesterday's output survives.
Sometimes two runs share a bug. Sometimes the test framework loses the
failure. The remedies differ even when the tests have identical phases.

### When does a sequence earn its length?

**squishy @ 5401784** · `swiftsquishy/Tests/ReplayTests.swift`,
`testConsumedCommandsReproduceMovementThroughIdleEnding`. A live game and
one with recording disabled receive the same commands. A viewer replays the
saved game. All three must agree on positions. My favorite line asks whether
the first unit actually left its starting point. Three perfectly stationary
armies could otherwise agree. And there's a lovely detail in the clock.
The last recorded command lands on tick 2, the recording ends at 30 and
the viewer is asked to advance to 100. Expecting 30 gives the quiet part
of the recording an observable meaning. This still leaves file exchange
between the browser and iOS to the separate checks in the testing guide.

**ze-great-dashboard @ 09ebefa** · `test-history-polling.test.tsx`,
“current polling remains authoritative during repair”. Here the author
splits time in two. One case advances the clock with history pending and
expects two current calls and one history call. Another releases history
and checks that the trend grows while the current signal survives. A correct
final chart could hide a pause in polling. The separate exercises tell a
maintainer which transition broke. The guide's question “What actually has
to wait?” helps explain the distinction between advancing time and awaiting
a response.

Keep the replay together because agreement across runs is the claim.
Split polling because either obligation can fail independently. This is a
useful pair for teaching the [skill's existing rule](../../skills/testmints/SKILL.md#find-the-behavior-and-its-owner).

### What should survive a second run?

**jsmints @ 3d60d05f** · `PlaywrightTestPluginFunctionalTest.kt`, “installer
passes browser overrides and profiles”. A tiny shell script stands in for
Node and writes its arguments. The test runs Gradle twice, checks cache
reuse on the second attempt and reads the exact arguments each time.
The line that brings me joy is `arguments.delete()` inside the loop.
Keep the cache, throw away the receipt. Otherwise a skipped second invocation
could take credit for the first. The fake can't establish that WebKit installs.
This is ordinary JUnit with a temporary folder and a very visible exercise.

**ze-great-tools @ f70ad5bb** · `KlibWarningFunctionalTest.kt`, “parallel
project and Maven routes”. Here TestMints wraps one real Gradle invocation.
One archive travels two routes. Another build has its own `shared.klib`.
The test sorts warning lines, preserving duplicates, then counts advice per
build. A set would hide double reporting. A global count of two would allow
both pieces of advice to land in one build. The worked example in
`agents.d/context/TESTING.md` invites the reader to predict the output first.
That's a particularly good way to review a complicated fixture.

Both plugin suites spend time on real Gradle behavior. One deliberately
retains state across invocations. The other puts different identities in
competition within a single invocation. “Fresh fixture” alone wouldn't tell
a reader which state matters.

### How much output should a reader see?

- **Coupling @ e8d5c8f25** · `CurrentPairsCLITest.kt`,
  `willReturnCurrentPairsFromQuery`. A stub supplies data. The test checks
  the first query, exit code and formatted text together. A wrong party ID
  could still get a plausible stub response. Checking the query catches it.
  Reusing `callSign()` in the expectation leaves spelling of the call sign
  to another test. The CLI example shows where it belongs.
- **kotlinpoet @ 51b218bd** · `TypeSpecTest.kt`, `basic`. You can read
  the generated Taco class right below its builder and spot a missing
  override. The adjacent numeric hash expectation needs more context.
  Before updating that number I'd ask who relies on its stability.
- **gilded-rose-la @ 58b6a2e** · Java-Approvals,
  `GildedRoseApprovalTest.java`, `thirtyDays`. It sends the entire console
  transcript from `Program.main` to approval review. Days 0 through 30 let
  a reader follow several items across expiry. The program itself flags
  Conjured Mana Cake as unfinished. Preserving a transcript could preserve
  that defect too. No approved transcript was tracked in this module.
  The method also replaces standard input and output without restoring
  them locally, a useful teardown question for this kata.

Choose the size of the expectation by asking what a reviewer could confidently
approve in a diff. I'd happily review a generated class inline. For a change
to expiry rules I'd first want the day before and the day after, even with
a transcript available.

### Who catches a broken test framework?

**testmints-js @ 1252a1f** · `test/mint.test.ts`, “Node assertion failures
propagate without integration”. An inner Node assertion expects 43 from
20 + 22. Outer Vitest soft assertions check the error type and both numbers.
I love that 43. A reader can predict exactly what should go wrong. Vitest
can record a mismatch even if an executor swallows a thrown assertion,
provided the outer verification runs.

**testmints @ 5c13725** · `TestMintsTest.kt`,
`whenExerciseReturnsNullItStillRunsVerify`, and the async module’s `AsyncMintsTest.kt`,
`verifyWillCaptureFailures`. The first moves the observation outside the
null-result path. The second awaits a failing mint and checks the message.
Both still depend on outer verification running. The [local guide](../context/TESTING.md#can-the-assertion-still-run)
already identifies the next boundary for universal suppression, the runner.

### What to try at the next design review

1. **Shared skill.** Try extending the existing [skip-the-action question](../../skills/testmints/SKILL.md#check-that-the-evidence-can-fail)
   with “If only the second action disappeared, whose output would I read?”
   Use the cached installer as the example. Keep the addition only if it
   helps readers identify both what to retain and what to clear.
2. **Repository guide.** Try the tools team's prediction exercise on
   `verifyWillCaptureFailures`. Ask what the runner sees if only the inner
   failure disappears, then if all verification disappears. The first
   should fail the message check. The second can erase that check too.
   Keep runner-specific advice here. The existing guide may suffice if
   reviewers already distinguish those cases.
3. **Evaluate the wording.** The dashboard retrospective in
   `docs/logs/testmints-experiment-methodology-retrospective.md` (0f3c60c)
   records three synthetic studies. All groups passed the endpoint tasks.
   Prompts gave away requirements or a local repair was obvious. One rubric
   expected a particular account of setup that the question never requested.
   Reuse the separation of participants and coordinator. Retire those tasks.
   My proposed installer example also risks teaching the answer in the new
   wording and then testing recall. Instead select unrelated historical
   reviews before drafting advice. Include a case where reuse is correct.
   Hold code fixed across versions. Score predictions against observed
   behavior, including false alarms. Treat a small pilot as a check on the
   task's usefulness.

### Where the same idea led to different practices

- Squishy (5afe502 and `agents.d/context/TESTING.md`) separates replay
  fidelity from a player's ability to cross a passage. Replaying a recording
  holds commands fixed. After a mechanics change the player can choose new
  orders. Explain the first divergence before revising the route. Keeping
  the old gestures forever could reject a perfectly playable improvement.
- Dashboard (`docs/testmints-case-study.md`, “When the same cost changes
  phase”) uses phases to investigate cost. Navigation was setup for refresh
  and exercise for delivery. Counting script requests reunited the two.
  The same study combined private widget checks and caught a leak on refresh
  even when the reading was correct. Contrast the split polling checks above.
  Decide whether an observer needs to stay alive across the transition.
- jsmints (`TESTING.md`) recommends a TestMints template when shared setup
  and cleanup read better together. Dashboard (`docs/agents/testing.md`)
  keeps fixtures and hooks with the runner. Before extracting common setup,
  identify who already controls its lifetime and who pays for each use.

No convention changes adopted.

### What should a failure ask us to reconsider?

RoB reported that routine product iteration in Squishy repeatedly invalidated
tests written to satisfy testing guidance. Updating expectations became
ordinary enough to threaten the attention a meaningful failure would get.
That history comes from the maintainer. The current guide shows how the team
distinguishes a scripted route from a player's goal.

> **RoB:** “the former should ask you to declare the feature wrong clearly before making a change”

Here “the former” means a test documenting a feature. The review question
is whether a maintainer can say which feature decision they would reverse
by accepting a changed result. A reader can understand exactly how a number
was calculated and still have no idea why anyone wants it preserved.

Consider the same final positions in two reviews. A recording should reproduce
the positions observed in live play. A new movement rule could change both
sets of positions together while preserving that agreement. A separate test
of passage through a gate might still fail. Check whether the player can
cross with different orders before deciding the feature has been lost.
The expectation may have mistaken one successful strategy for a requirement.

This extends [MINT-10](MINT-10-feature-intent.md). That review asked whether
a narrower test still communicates a decision. This one asks whether we
ever meant to commit to the decision the test appears to document.
The proposed [skill design](../../docs/design/testmints-skill/README.md)
change is to make that choice explicit before evaluating fault detection.
How best to express it in the shared skill remains open.
