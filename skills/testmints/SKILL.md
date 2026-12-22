---
name: testmints
description: Write, review, and refactor tests using Testmints or the four-phase approach in any language. Use when asked to clarify test phases, untangle scenarios, or assess whether assertions would catch a plausible regression. Help with Testmints adoption when requested.
---

# Testmints

A valuable feature deserves an executable example. A reader should be able to tell **what someone relies on** and **what would fail if they lost it**.

What made someone want it to work that way? Look for the reason in the request, a reported problem, or a caller that relies on the result. If all you know is what the code does today, describe that observation and leave the reason open.

## What would accepting the new result mean?

A test called “the hungrier creature gets the meal” fails. After three turns Fern has 17 energy instead of 20. Did someone else eat, did the meal get smaller, or did moving cost more?

Give Fern and Moss one meal they can both reach this turn. Fern is hungrier. Moss is closer. Check that Fern gets the meal. Now the two rules pick different winners. If Moss wins, ask whether the team wants proximity to take priority. If hunger still decides, fix the implementation. If the rule has changed, show players what it now takes to win.

Changing the meal’s value should leave the contest alone. If the feature is the energy a meal supplies, show the exact gain with no competing costs.

**Try a change you’d welcome and a mistake you’d regret.** Suppose a movement improvement breaks yesterday’s route through a gate. If players can still cross with different orders, update the example of how to get through. If the gate is impassable, the example caught a lost feature.

For faithful replay of that same journey, even one square of drift matters. Compare playback positions with those recorded during the crossing. Check that the player crossed, too. Two stationary runs could agree perfectly.

When ordinary improvements routinely require new expected values, accepting changes becomes a habit. The next change might cost someone a feature.

## Find the behavior and its owner

Trace each assertion back to the action it checks. Who owns that action? What must already be true, what changes, and how can a caller tell? Look for actions hidden in setup or verification.

**What would a reader have to piece back together if you split the scenario?** Keep the live journey and its replay together so readers can see which positions must match. Keep several effects of one action together, too. If unmounting a view aborts a request and stops polling, observe requests continuously through unmount and the next polling deadline. A fresh observer could miss a request in between.

Give independent transitions their own scenarios. To show a timeout, start with a pending request, advance to its deadline, and verify the abort. To show recovery, arrange and await the timeout in setup, advance to the next poll, and verify that a new request completes. Account for each original assertion when moving it.

### Can you still see the decision?

Use the narrowest interface that still shows the decision the caller cares about. Suppose a release owner retries an upload of the same version with different contents. Comparing hashes can reveal the difference. The owner wants to know whether the publisher will overwrite the artifact, reuse it, or report a conflict.

A preview can demonstrate how the publisher recognizes a conflict. To show that retrying is safe, make the retry. Check both the conflict and the original contents afterward. The publisher could overwrite the artifact before reporting a conflict.

### What does the hard part prove?

When an example feels expensive to arrange, run, explain, or maintain, ask which part of the promise justifies that work.

Suppose a change to sorting breaks twenty examples. Did people complain that names jumped around on refresh? Show two guests, return the same records in reverse order, and check that both guests kept their places. A stable order by signup date could work just as well as alphabetical order.

A host looking up guests by surname on paper needs alphabetical order. Choose guests who signed up in a different order. Could you ask for the sorted list directly? If the host reports that printing drops a guest at a page break, keep the trip through printing and check the guests on both sides of the break.

If a decision is difficult to exercise directly, describe the interface that would help, the work it would save, and the interactions that would still need checking. Leave production design changes to the team.

## Make the phases tell the story

Suppose the host wants each guest invited once, even when guest lists overlap. **What’s the same, what’s distinct, and how does that change the expected result?**

- **Setup** makes the decisive relationships visible. Put `alex` on both lists. Add `otherAlex`, a guest with the same name and a different address, to just one. Give this scenario a fresh recording mailer.
- **Exercise** shows what the host does. Pass both lists to the invitation service in one call. Let the service decide who gets mail.
- **Verify** shows what happened to each guest. Compare the recorded addresses with the two guests’ addresses, keeping duplicates and ignoring order. A total of two would pass if both invitations went to `alex`. A set would hide an extra invitation.
- **Teardown** releases resources the scenario acquired. An in-memory list needs no cleanup. If the example opens a mail server, pair acquisition and cleanup through the supported lifecycle. Leave shared mock, global, and timer restoration in existing runner hooks.

These phases describe the example in any language. Follow the project’s runner, assertions, and conventions. Introduce a Testmints dependency only when the user asks to adopt it.

### Can you tell the same story from the name and the body?

Read the name in its suite and predict what the body should show. Then cover the name. Could you recover “guests on overlapping lists each get one invitation” without opening a helper? If the lists never overlap, even a perfect name can’t make the example demonstrate that rule.

Use the caller’s words. Follow local naming conventions and consider leading with the input or starting condition that distinguishes neighboring cases. Let the suite carry what they share.

Favor realistic use, then brevity. Keep registration and the subject action visible. Extract reusable setup or a stable assertion when the decisive details stay in view. Refer to values through their existing owner when practical. If a call can mutate the evidence, take a separate snapshot before the call.

### Did you observe the right call?

Await the subject’s completion handle when available. Advancing fake time can leave unrelated I/O pending. Without a completion handle, use a bounded wait for a live condition. Retry the observation alone. To rule out a late duplicate, observe through the point when sending is finished. Sending invitations again on every attempt could create the very duplicates you’re investigating.

For expected failure, capture the outcome of the specific call and make unexpected success fail the test. A setup failure could otherwise pass for a rejected invitation.

## Check that the evidence can fail

**Which assertion fails with the bug present, and why?** Read the implementation and try a plausible mistake. If someone deduplicated guests by name, which address would go missing? If they skipped deduplication, which address would appear twice?

**Would verification pass if you skipped the action?** For an expected change, arrange a starting state that makes the change visible. For a promise that something stays unchanged, establish that the action actually ran. Skipping the retry would leave the original bytes intact but produce no conflict.

To prove an action is suppressed, give it a chance to happen. Silence after unmount proves little if the next poll was never due. Advance to the deadline with polling otherwise eligible. Check that a pending request or another rule couldn’t independently prevent the poll.

For a regression, look for the same behavioral assertion failing with the bug and passing with the fix. You can observe the failure while reproducing the bug or later against the buggy revision. A compilation error leaves the assertion untested.

For a new or changed rule, try the prior behavior or a small reversible fault when practical. Check why the assertion fails, restore any temporary change, and confirm the test passes again. If the real boundary is unavailable, record the limitation and the nearest representative evidence.

## What would another case teach us?

Name a mistake the current suite would miss. If the invitation test checks only the total, strengthen it to check each address. Once it distinguishes both guests and catches duplicates, what would a second same-name example add?

Suppose a list accepts up to 50 guests. A test with 20 would still pass if someone changed `size > 50` to `size >= 50` in the rejection rule. A passing example with 50 catches that mistake and shows readers exactly what “up to” means.

**Does that need a new test?** If 20 stands for any valid list, try 50 in its place. If 20 also demonstrates a small-group discount, preserve that evidence. For uniform input-to-outcome mappings, use named, branch-free case tables with fresh mutable collaborators per case. Usually skip cases that serve only to increase coverage or would require inventing a special branch to make them fail.

Use the team instructions you’ve been given and the guides they link to. There’s no need to search the repository for more rules. For routine choices, pick a representative value and move on. When different reasonable choices would substantially change the suite, explain the choice and suggest where to record it.

> The guide covers naming and leaves case selection open. I’d give each documented limit an example because readers need to know whether the endpoint counts. I’d add that preference to the testing guide.

## Library references

For syntax, lifecycle, or adoption details, use the reference that matches the project’s library and check the version in use. For other implementations, use their documentation and tests.

- [Kotlin Testmints](references/kotlin.md)
- [JavaScript and TypeScript Testmints](references/javascript.md)

For more on the design, read [The Quality of Test](https://github.com/robertfmurdock/robertfmurdock.github.io/blob/master/_posts/2020-04-24-TheQualityOfTest.md) for the testing priorities and [The Flavor of Mint](https://github.com/robertfmurdock/robertfmurdock.github.io/blob/master/_posts/2020-04-28-TheFlavorOfMint.md) for how executable phases support them.
