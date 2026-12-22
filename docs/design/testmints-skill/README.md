# What belongs in the TestMints skill

The [shared skill](../../../skills/testmints/SKILL.md) helps people write and review tests in any language, including projects that use ordinary code for all four phases. Its strongest opinions concern what a test proves and how clearly it communicates that behavior to the next reader.

[Tests as executable feature documentation](feature-documentation.md) asks what makes a behavior worth preserving and how a reader can recognize that decision when an expectation changes. [RoB’s words on testing](rob-log.md) preserves the original discussion.

## Leave the development order to the team

> **RoB:** “i don't want to get into the business of dictating the *process* of development to a team.”

Setup, exercise, verify and teardown describe the logical structure of a scenario. An author might start with an assertion, discover the starting condition while debugging, or write the whole test after the implementation. A reader should still be able to identify the decisive condition, the action and the evidence for the outcome.

For a regression, ask how we know the test would catch the bug. Someone working test-first might see the assertion fail before fixing the code. Someone reviewing an existing fix might run the new test against the previous revision. In either case, check why it failed. A compilation error says little about whether the assertion detects the bug.

The skill can suggest techniques and explain when they help. Sketching a scenario in the caller’s words can guide fixture design. The same sketch can expose a confusing choice of names during review. The value lies in making the behavior easier to recover from the test. Leave the timing and choice of technique to the author.

## Follow test difficulty back to the behavior

When a test is hard to arrange, run or observe, ask what the difficult part proves. Waiting for a scheduled update can matter when checking the scheduler. When checking whether a rejected run ignores later updates, the decisive step is attempting another update after rejection. A long wait can still leave that step untested.

The skill can point out a missing way to exercise that decision directly and explain what integration evidence would still matter. The team decides whether to change the production design. A difficult test alone is weak grounds for prescribing an extraction.

## Respect the project’s conventions

Keep advice that travels across projects in the shared skill. Put library syntax and lifecycle details in the [Kotlin](../../../skills/testmints/references/kotlin.md) and [JavaScript and TypeScript](../../../skills/testmints/references/javascript.md) references. Keep instructions for testing TestMints itself in the [repository testing guide](../../../agents.d/context/TESTING.md).

[Test names as a verbal checksum](test-naming.md) illustrates the distinction. The skill can help a reader compare a name with the behavior its body demonstrates. Each project decides how to spell its test names and when a distinct failure deserves another case.

Teams can put preferences directly in the instructions they already give the agent or link to a guide from those instructions. Here the [case selection rule](../../../AGENTS.md#adding-test-cases) asks whether a new case would require an implementation improvement. The [testing instructions](../../../AGENTS.md#testing) also point to a [guide that asks authors to run a focused example against the old behavior first](../../../agents.d/context/TESTING.md#start-with-the-failure). Both choices belong to this project.

A team can specify just the decisions where consistency matters. If the supplied guidance covers only naming, a reviewer can still recommend a boundary example and explain the error it catches. If choosing between representative examples and a full set of limits would change the suite substantially, explain which approach the review assumes and suggest recording that preference. A routine choice between equally useful inputs needs no such discussion.

## Retired evaluation exercises

Before choosing an exercise for a blind comparison, check this list. Leave retired exercises out of the comparison. They can still serve as teaching examples. When retiring an exercise, record the example and the reason here.

**Concurrent JVM log output.** The review asked whether to replace a substring check with `assertOutputBlocksInOrder`. The prompt highlighted concurrency and the helper name gave away the ordering requirement. Both reviewers recommended the same fix without having to decide when to leave a good test alone. See the [pilot results](../../../agents.d/work_completed/MINT-15-guidance-pilot.md#outcome).
