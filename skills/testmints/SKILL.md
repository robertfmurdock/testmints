---
name: testmints
description: Write, review, and refactor tests using Testmints or the four-phase approach in any language. Use when asked to clarify test phases, untangle scenarios, or assess whether assertions would catch a plausible regression. Help with Testmints adoption when requested.
---

# Testmints

Use setup, exercise, verify, and teardown to reason about what a test arranges, which behavior it exercises, and how it proves that behavior. These phases can be expressed with ordinary code in any language. Follow the project's runner, assertion library, and test conventions. Introduce a Testmints dependency only when the user asks to adopt it.

Prioritize evidence that detects a broken contract, then make the contract clear to the next reader. Keep the relevant starting state, the use of the feature, and the evidence easy to find. Favor realistic use, then brevity and a single focused scenario. When those goals compete, preserve the stronger evidence and clearer explanation. Repeat a few lines of setup if extracting them would hide the condition that makes the test meaningful.

## Find the behavior and its owner

Trace each meaningful assertion back to the action it checks and the subject that owns the behavior. Look for actions hidden in setup or verification. For each transition, ask what must already be true, what changes it, and how a caller can tell.

Give independent transitions their own scenarios. For “times out a request and polls again,” start with a pending request, advance to its deadline, and verify the abort. In the recovery scenario, arrange and await the timeout in setup, advance to the next poll, and verify that a new request completes.

When untangling scenarios, describe each starting state, action and observable result. Show where the existing assertions would go.

Keep several effects of one action together, such as an unmount aborting a request and preventing later polls. Keep a sequence intact when the relationship between actions is the behavior, as with replay or idempotence.

Use the narrowest interface that exercises the contract and makes the caller’s expectations clear. Reading a prebuilt file tells you what it contains. To check that schema generation is deterministic across input orders, call the serializer with the same entries in different orders and compare the results. If delivery matters too, exercise the build and compare the delivered bytes with the expected output. Reuse existing tests where practical and preserve distinct evidence when consolidating.

### Can you still see the decision?

Suppose a release owner retries an upload. The same version already exists with different contents. A quick check that the hashes differ might catch the same comparison bug as the retry test. It would pass whether the publisher overwrote the artifact, reused it, or reported a conflict.

It’s easy to ask “Do the hashes match?” Would it help the release owner to ask “What would happen if I tried again?” If the publisher already answers that question, check for a conflict there. Otherwise, check for it on retry.

Either way, check that the published contents stay unchanged after the retry. The publisher could overwrite the artifact before reporting a conflict.

## What does the hard part prove?

When a test is hard to arrange, run, or observe, ask which part of the promise requires that work. Keep integrated evidence when the interaction itself matters. If no existing interface lets a caller exercise a decision directly, describe the interaction that would help and what it would save. Leave production design changes to the team.

Even an exact price assertion can require navigating checkout for every discount case. Could a caller supply a basket and a discount and check the quoted total directly? A checkout test would still show that shoppers see the quoted price.

## Make the phases tell the story

- **Setup** arranges fresh scenario data, collaborators, and resources. Define meaningful values once and carry them through the subject call into verification. Refer to them through their existing owner when practical. Keep a separate pre-action snapshot when the earlier state is part of the evidence.
- **Exercise** visibly calls the subject. Await its completion when it exposes a completion handle, and return the outcome that verification needs. Advancing fake time controls scheduled work and can leave unrelated I/O pending. For expected failure, capture the outcome of the specific call and make unexpected success fail the test.
- **Verify** asserts on observable results, state, or collaborator interactions from that execution. When the subject has no completion handle, use a bounded wait for a live condition. Keep subject calls outside retrying assertions.
- **Teardown** releases resources owned by the scenario. Pair acquisition and cleanup with the supported lifecycle mechanism. Keep shared mock, global, or timer restoration in existing runner hooks.

Prefer helpers that arrange a reusable world or name a stable assertion while leaving registration and the subject action visible. Use named, branch-free case tables for uniform input-to-outcome mappings. Keep fresh mutable collaborators in each case's setup.

### Make the relationships visible

**What’s the same, what’s distinct, and how does that change the expected result?** Try describing the scenario in the caller’s words. Use those words to name the people or things involved. When reviewing a passing test, see if you can tell the same story without opening a helper.

Suppose each guest should get one invitation. Alex appears on two guest lists. Another guest is also named Alex but has a different email address. Use the same `alex` on both lists and add `otherAlex` to just one. Send the invitations and check that each address received exactly one.

**Could one result stand in for another and still pass?** A total of two invitations would pass if both went to `alex`. Comparing the set of recipients would miss an extra invitation. Compare the full list of addresses, keeping duplicates and ignoring order.

If the rule is hard to see, try another phrasing. Compare what a reader can see and which mistakes each version catches. For a single guest, a direct check that they received one invitation may already say everything you need.

## Name the behavior

Read the test name in its enclosing context and predict what the body should show. Then read the body on its own and check whether you’d give it roughly the same name.

A test name can state an observable rule that the body illustrates with a representative case. Leave literal details to the body unless they help distinguish the case.

Follow the project’s naming conventions. Consider leading with the input or starting condition when it helps readers compare cases. Let the enclosing context carry what the cases share.

## Check that the evidence can fail

Start with the observable behavior that earns the implementation’s complexity. Read the related production code and identify a change a maintainer might reasonably make, such as removing a branch or moving a wait. Use that change to check whether the scenario would reveal the loss of the behavior it claims to demonstrate.

If the expected result could already be true before exercise, ask whether skipping the subject action would still let verification pass. When it would, arrange a starting state where the expected result depends on the behavior under test.

**Which assertion fails with the bug present, and why?** A regression test should catch the bug at the closest meaningful interface and pass with the fix. Seeing the assertion fail while reproducing the bug tells you as much as seeing the same failure later against the buggy revision. If the test only fails to compile, you still don’t know whether it catches the bug.

For a new or changed contract, try the prior behavior or a small reversible fault grounded in the implementation when practical. Check why the assertion fails, restore any temporary change and confirm the test passes again.

Isolate the condition the test claims to prove. A throttle test must make the action otherwise eligible so that a separate eligibility rule cannot also suppress it.

To prove an action is suppressed, give it a chance to happen. If a build ends before the next scheduled update, silence after a server rejection proves little. A caller could attempt another update on the same rejected run, finish it, and check that neither action sent a request. The real build still matters for proving the scheduler triggers updates.

If the real boundary is unavailable, record the limitation and the nearest representative evidence.

## What would another case teach us?

Try to name a mistake the proposed case would catch that the current suite would miss. If the invitation test checks only the total, strengthen it to check each address. Once it checks that both guests named Alex received one invitation each, what would a second same-name example add?

Suppose a guest list accepts up to 50 people. A test with 20 guests would still pass if someone changed `size > 50` to `size >= 50` in the rejection rule. A passing example with 50 would catch that mistake and show readers exactly what “up to” means.

**Does that need a new test?** If 20 just stands for a valid list, try 50 in its place. If the test with 20 also demonstrates a small-group discount, preserve that evidence. Usually skip cases that serve only to increase coverage or would require inventing a special branch to make them fail.

### How does the team choose cases?

For team preferences, use the instructions you’ve been given and the relevant guides they link to. There’s no need to search the repository for more rules.

For routine choices, pick a representative value and move on. When the available guidance leaves room for substantially different suites, recommend one on the strength of the evidence. Say which choice was open, explain the preference you assumed and suggest where to record it for future reviews.

> The guide covers naming and leaves case selection open. I’d give each documented limit an example because readers need to know whether the endpoint counts. I’d add that preference to the testing guide so the next reviewer can apply it too.

## Library references

When working with a Testmints library, follow the project's runner and the relevant library version. Read a matching reference when you need syntax, lifecycle, or adoption details. For other implementations, use their documentation and tests.

- [Kotlin Testmints](references/kotlin.md)
- [JavaScript and TypeScript Testmints](references/javascript.md)

For more on the design, read [The Quality of Test](https://github.com/robertfmurdock/robertfmurdock.github.io/blob/master/_posts/2020-04-24-TheQualityOfTest.md) for the testing priorities and [The Flavor of Mint](https://github.com/robertfmurdock/robertfmurdock.github.io/blob/master/_posts/2020-04-28-TheFlavorOfMint.md) for how executable phases support them.
