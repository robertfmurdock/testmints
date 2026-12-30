# RoB’s words on Testmints for TypeScript

Dated excerpts from working conversations, in RoB’s original wording. The surrounding text gives
the question under discussion and what changed. See the [shared testing guide](../../agents.d/context/TESTING.md)
and [package conventions](project-philosophy.md) for current guidance.
Keep earlier entries when an idea changes and append the new direction with its context.

The [shared skill log](../../docs/design/testmints-skill/rob-log.md) records
decisions about testing across languages.

## 2026-12-23 — Can the tests explain the feature?

The [run comparison tests](../test/compare.test.ts) for
[JMIN-2](../agents.d/work_completed/JMIN-2-compare-runs.md) passed, and each deliberate fault had
failed the right assertion. RoB kept asking for a different kind of review.

> how well does this fit with the repo's design goals and philosophy

> how well do these tests represent the value of testmints

> out of ten, how would you review these tests for readability and communicating what the features are

Claude scored them 8 for readability and 7 for communicating the features. No test name mentioned
that the report ranks tests by setup saved.

> i want to get them to 9

The names now state what the report does, and the first example shows the real command-line flags.
See [reviewing tests as documentation](../../agents.d/context/TESTING.md#review-the-final-suite-twice).
RoB later [made 9 the bar](#2026-12-23--the-bar-and-who-decides) for the repository.

## 2026-12-23 — Tests in the weeds

Claude had called some of the gaps in those tests “partly fine” because other files were the
showcase for writing tests with Testmints.

> yes. and we want all of the tests to be good examples, but some are more mainstream and some are more in the weeds. thats normal, lots of suites need that. so we want them to be the best more readable version of an in the weeds test as it gets

The suite was reordered to go from everyday questions to unusual ones. Each example now carries
its deciding facts from setup into verification. See
[tests are the first-class examples](../../agents.d/context/TESTING.md#review-the-final-suite-twice).

## 2026-12-23 — What a test makes permanent

The seventh comparison example said that inserting a test changes the ID of the one below it, so
that test is no longer compared.

> is 7 an intended thing or are we cementing something vitest just happpens to do

Vitest numbers tests by position. The example would have failed if Vitest made its IDs stable, and
the rule behind it stopped useful comparisons. Claude proposed matching on the full title instead.

> yeah its bad to add tests that make something we dont want or dont care about permenant

The example now shows that inserting a test leaves the others comparable. See
[what a test makes permanent](../../agents.d/context/TESTING.md#what-a-test-makes-permanent).

## 2026-12-23 — The bar, and who decides

Claude asked whether 9 out of 10 should apply to every suite.

> yeah in this repo it is the bar. 10/10 better tho. im a little nervous that agents will just start reviewing themselves more generously though if we write that down, esp if they look at other tests checked in and think oh that must be a 9 or 10

It had already happened. Claude rated the comparison tests about a 9 after its own edits. RoB’s next
question found that the seventh example preserved a Vitest quirk.

The guidance states the bar and asks authors for specific gaps instead of a score. It also says not
to use checked-in tests as the measure. See [the bar](../../agents.d/context/TESTING.md#the-bar-is-9-out-of-10).
Whether this keeps reviews honest remains open.

> if its cheap, a subagent might be more objective?

A small subagent read only the test names and then the suite. From the names it thought tests that
share a title were matched, when they aren’t compared at all. It also took “a wait only moved” to
mean time moving between tests. Claude had missed both. A second reader described every rule
correctly from the revised names.

> include the suggestion abiut how tonuse an agent to check test names and check that test bodies align with the names, etc

After several rounds, RoB asked about the quality of what came back.

> are you finding the agents are giving you feedback on things youre not asking for or interested in?

Readers kept questioning settled decisions, loose words and exact message text, partly because the
prompts invited it.

> may need to few shot em

See [ask a fresh reader](../../agents.d/context/fresh-reader.md), which has a prompt with sample answers. The first reader
to use it returned three items. All were accurate, and none questioned a settled decision or
wording. That is one trial, and the prompt also listed deliberate decisions for the first time.
Whether the samples narrow what readers look for remains open.

## 2026-12-23 — Where known limits belong

A reader using the sample answers reported a misleading result that was already recorded in the
work card.

> i dont mind the design feedback like misleading result, but it makes me think we might want to document known limitations or quirks so they can focus on stuff we havent already considered. obvs the best documentation should be in the code itself somehow. thoughts?

Claude suggested removing the limit, then making the output admit it, then a comment on the line
responsible, then the README.

> yeah i think thise rules make sense, with an asterix for factoring the comment into functional code being allowed as long as semantics work

> *allowed and sometimes oreferred to the comment lol

The comparison script now reports `cannot match file` where it used to claim a removal and an
addition. See [known limits](project-philosophy.md#show-known-limits-where-they-matter).
[JMIN-11](../agents.d/work_completed/JMIN-11-vitest-result-file.md) would remove that limit.

## 2026-12-25 — Where to exercise variations

While reviewing reporting, Codex proposed simplifying the filesystem setup in the tests.

> and remember, we can always refactor the code to move targetted variations to be on a particular subsystem rather than have to flow the whole system theyre currently trsted against. i have a feeling agents tend not to notice that as an option

The current interface can be part of the problem. For example, checking how a reporter handles
a pending result should not require configuring a Vite plugin. Keep an example that proves
the plugin installs the reporter and exercise result variations on the reporter itself.
See [design feedback](../../agents.d/context/TESTING.md#treat-hard-to-write-tests-as-design-feedback).

## 2026-12-25 — Subsystem design and testability

After the reporting refactor, RoB reflected on what made the examples easier to write and read.

> clean subsystem factoring makes a big difference in clear testability of code. maybe thst should be in guidance somehow

The reporter examples used to construct a Vite configuration to reach a decision about a
test result. Extracting the reporter made its inputs visible and let the examples call it
directly. Hiding the configuration in a helper would have left that dependency in place.
See [treat hard-to-write tests as design feedback](../../agents.d/context/TESTING.md#treat-hard-to-write-tests-as-design-feedback).

## 2026-12-30 — Sharing features across runners

While reviewing the Node recipe alongside Vitest and Playwright, RoB described
the goal for the JavaScript implementation.

> makes sense to me. my objective would be to make as much code as possible unified for all testing environments, with minimal adaptation to particulars. that way we don't have to repeat a ton of feature tests for every type of target

The [shared testing guide](../../agents.d/context/TESTING.md#shared-behavior-and-runner-integration)
applies this to the executor and its adapters. The [package conventions](project-philosophy.md#own-the-lifecycle-honestly)
describe which parts of the lifecycle each owns.

## 2026-12-30 — Runner cancellation and application cancellation

We discussed a cancelled test attempt and a test verifying how an application
recovers a draft after a cancelled save.

> yeah i think that is the cleaner contract too - testmints is essentially running within a runner's context, so it should respect it as broadly as possible while still tryign to keep its own promises.
>
> can we get there with a deprecation of the current behavior and the ability to opt-in to the preferred behavior, with intention to promote and remove the deprecation in the next major?

[MINT-60](../../agents.d/work_completed/MINT-60-runner-cancellation.md) records the proposed
migration. The executor would respect runner cancellation while the scenario
controls application cancellation. The opt-in interface remains open.
