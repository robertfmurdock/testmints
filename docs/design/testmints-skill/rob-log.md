# RoB’s words on testing

Dated excerpts from design conversations, in RoB’s original wording. The surrounding text identifies the question under discussion. See the [design index](README.md) for the current interpretation. Keep earlier entries when an idea changes and append the new direction with its context.

## 2026-12-22 — When failures become routine

During the [cross-repository review](../../../agents.d/work_completed/MINT-12-testing-practices.md), we discussed why a recorded sequence of commands might stop working as a game evolves.

> yeah i happen to know squishy was adding a lot of tests that had to thrash because they were obeying the letter of the law when it comes to testing and missing the purpose, which meant normal product iteration caused test thrash which means that invaliding existing tests becomes extremely normal which means they're not going to be respected when it matters

> this is part of why i tend to harp on testing as a documentation of a feature rather than testing as regression proofing. the latter is easier to disregard when you think you know better. the former should ask you to declare the feature wrong clearly before making a change

## 2026-12-22 — What makes a feature valuable?

After the first draft of [Tests as executable feature documentation](feature-documentation.md), Codex asked what makes a feature worth documenting with a test.

> i'd actually flip that a bit. assumed: a valuable feature is worth documenting with a test. therefore, the operating question is what makes a feature valuable vs incidental

> a sort of intuitive way to approach this is 'if you feel motivation that the code should operate in a specific way, then there's something you think is valuable about that feature. if so, then you should probably test it. if the idea of testing it suddenly makes you feel differently, then maybe it wasn't valuable after all'. now, that's very human emotion oriented and i don't think it maps well to agents. but its been useful to me in the past

We discussed whether a different implementation would have satisfied the same motivation.

> yeah and in some ways agents can express similar pressure as expensiveness in various forms.

The [design note](feature-documentation.md#what-made-you-want-it-to-work-that-way) explores one interpretation of that pressure. How well the questions work for agents remains open.

## 2026-12-22 — Quality of the shared skill

While reviewing the [MINT-14 revision](../../../agents.d/work_completed/MINT-14-reviewing-feature-expectations.md), RoB reiterated the minimum quality for the skill as a whole.

> rememer we have to keep the skill at 9/10 or better quality

The [shared skill](../../../skills/testmints/SKILL.md) now opens with the purpose of an executable example. How to calibrate the rating remains open.

## 2026-12-26 — Showing the real test in documentation

After the [cleanup investigation](../../../agents.d/work_completed/MINT-17-partial-setup.md#outcome),
we discussed how a manually checked example could drift from the tested API.

> yeah i dont love documentation examples - in my heart id rather have the documentation embed a reference to the real test seamlessly

I read this as a preference for the test to own the example. A reader
should see the relevant code in the flow of the explanation and be able
to open the whole test. How to render that reference and keep it current
in repository Markdown remains open.

## 2026-12-26 — How much of a test to show

We discussed rendering a test inline where a guide explains the behavior.

> yeah obvs we have to deal with the limits if markdown and peoples patience lol

A useful first trial would be to read the result in GitHub's Markdown
view. Can someone see what matters without scrolling past unrelated setup?
Show the whole test when it reads well there. Otherwise try an excerpt
that keeps the decisive input, action and outcome together, with a link
to the full test. If that is hard to do, look at what makes the test hard
to explain before adding more tooling. How to select an excerpt stays open.

## 2026-12-27 — Experiments, earned trust and judgment

After [a review of TestMints across its history](../two-times-three.md), RoB responded to seven observations about experimentation, complexity, expressive freedom, usability, self-testing, humor and judgment.

> 1. i think thats true - just because i think even experiments ought to be tested doesnt mean that theyre not experiments. testmints itself is a theory and attempt to exercise modeling in an area that is typically ignored for such things. 2. i see complexity thet solves a problem in an ongoing way as justified and ignorable going forward for the most part. one shouldnt need to look under the hood for a stable api very often, you should just trust it works... but when you do need to look, its good for it to be selfdescribing. that said its an open source project developed while i also had a full time job so there were limits on time to spend grooming it. 3. yes, reserving space for unexpected or innovating semantics is creatively important to me, because i know how hard it is to successfully communicate enough in a technical space, and its very easy for a system intended to empower to feel like chains. 4. most of my usability feedback is grounded in my own experience-ive been both people. 5. this is an explicit expression of my values tbh: i trust that a process consistently followed is *also* evidence that a system works. think of it like writing a compiler by hand, then usuing the compiler to make new builds of the compiler. i prove the component is trustworthy today, then refactor to use the best or most expressive tool at hand that is proven. the goal of testing is *not* to stop a malicious programmer from injecting fault-no amount of testing can protect from that. its to communicate and reinforce which features of the system are valuable. 6. might be good to bring some of thst back, even artificially. 7. judgement and good practices are deeply related. a constitution only works with a people who engage with it correctly - practices are the same. they need to reinforce each other in both directions to be effective

I read the compiler analogy as a reason to consider how trust was established before judging a self-hosted test in isolation. The [feature documentation note](feature-documentation.md) discusses what an example preserves. The [shared skill](../../../skills/testmints/SKILL.md#what-can-you-already-trust) now asks what a trusted helper can show when a promise changes. The [local testing guide](../../../agents.d/context/TESTING.md#choose-an-observation-that-survives-the-mistake) applies this to testing TestMints with itself.

## 2026-12-28 — One review standard for TestMints

After consolidating the testing guides, we discussed whether the
[JavaScript suite review standard](../../../javascript/docs/rob-log.md#2026-12-23--the-bar-and-who-decides)
should stay local.

> i think we should promote that standards to testmints as a whole

The [shared testing guide](../../../agents.d/context/TESTING.md#the-bar-is-9-out-of-10)
now applies the same 9/10 standard for readability and communicating the
feature to every TestMints suite. New or reworked suites get a fresh reader.

## 2026-12-30 — Shared behavior across testing environments

After the JavaScript adoption work, we discussed cancellation, configured
mints and validation across runners.

> makes sense to me. my objective would be to make as much code as possible unified for all testing environments, with minimal adaptation to particulars. that way we don't have to repeat a ton of feature tests for every type of target

The [repository testing guide](../../../agents.d/context/TESTING.md#shared-behavior-and-runner-integration)
applies this to where TestMints implements a decision and where its examples
belong. A common suite can still run on every supported target.

## 2026-12-30 — Another testing environment

RoB corrected the wording of a review question about adding a runner.

> added /another/. the fewer places in documentation we hardcode the number of things, the better.

The [review question](../../../agents.d/context/TESTING.md#shared-behavior-and-runner-integration)
now works as the set of targets grows. The [documentation guidance](../../../AGENTS.md)
keeps counts when the number itself matters.

## 2026-12-30 — Runner cancellation and application cancellation

We discussed a cancelled test attempt and a test verifying how an application
recovers a draft after a cancelled save.

> yeah i think that is the cleaner contract too - testmints is essentially running within a runner's context, so it should respect it as broadly as possible while still tryign to keep its own promises.
>
> can we get there with a deprecation of the current behavior and the ability to opt-in to the preferred behavior, with intention to promote and remove the deprecation in the next major?

[MINT-60](../../../agents.d/work_completed/MINT-60-runner-cancellation.md) records the proposed
migration. The executor would respect runner cancellation while the scenario
controls application cancellation. The opt-in interface remains open.

## 2027-01-01 — What normal builds exercise

We reviewed a library-only release path that required a separate switch
and stopped whenever a Gradle plugin needed to advance.

> ok well i don't want these one-off feature flags to stay around as they just create situations that normal runs and builds don't test

The [work checklist](../../../agents.d/context/WORK_CHECKLIST.md#start)
asks whether the normal path can handle all supported cases before
splitting a card. Local release checks can exercise the shared decisions
while approval still controls external writes.
