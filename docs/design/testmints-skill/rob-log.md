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
