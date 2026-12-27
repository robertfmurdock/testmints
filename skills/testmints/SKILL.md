---
name: testmints
description: Write, review, and refactor tests using Testmints or the four-phase approach in any language. Use when asked to clarify test phases, untangle scenarios, or assess whether assertions would catch a plausible regression. Help with Testmints adoption when requested.
---

# Testmints

A valuable feature deserves an executable example. A reader should be able to tell **what someone relies on** and **what would fail if they lost it**.

A test models a situation. Choose details that show why the result matters. Look for a request, a reported problem or a caller that depends on it. If all you know is today’s behavior, leave the reason open.

Start a review with what the example already shows. **What improvement should it allow? What mistake should it catch?** If the distinction is clear and the evidence holds up, keeping the example as written is a good outcome.

## What would accepting the new result mean?

A test called “the hungrier creature gets the meal” fails. After three turns Fern has 17 energy instead of 20. Did someone else eat, did the meal get smaller, or did moving cost more?

Give Fern and Moss one meal they can both reach this turn. Fern is hungrier. Moss is closer. Check that Fern gets the meal. Now the two rules pick different winners.

Even a rule the team is trying for a week deserves that example. If Moss wins, ask whether proximity should take priority. If hunger still decides, fix the implementation. If the team abandons the rule, retire that expectation with it.

Changing the meal’s value should leave the contest alone. If the feature is the energy a meal supplies, show the exact gain with no competing costs.

Suppose a movement improvement breaks yesterday’s route through a gate. If players can still cross with different orders, update the example. If the gate is impassable, the example caught a lost feature.

For faithful replay of that same journey, even one square of drift matters. Compare playback positions with those recorded during the crossing. Check that the player crossed, too. Two stationary runs could agree perfectly.

When ordinary improvements routinely require new expected values, accepting changes becomes a habit. The next change might cost someone a feature.

## Find the behavior and its owner

Trace each assertion to the action it checks. Who owns it? Look for actions hidden in setup or verification.

**What would a reader have to piece back together if you split the scenario?** Keep the live journey and its replay together so readers can see which positions must match. Keep related effects of one action together. If unmounting a view aborts a request and stops polling, observe requests continuously through unmount and the next polling deadline. A fresh observer could miss a request in between.

Give independent transitions their own scenarios. To show a timeout, start with a pending request, advance to its deadline, and verify the abort. To show recovery, arrange and await the timeout in setup, advance to the next poll, and verify that a new request completes. Account for each original assertion when moving it.

### Can you still see the decision?

Use the narrowest interface that still shows the outcome the caller relies on. A release owner retries an upload of the same version with different contents. Comparing hashes reveals the difference. Will the publisher overwrite the artifact, reuse it or report a conflict?

A preview can demonstrate how the publisher recognizes a conflict. To show that retrying is safe, make the retry. Check both the conflict and the original contents afterward. The publisher could overwrite the artifact before reporting a conflict.

### What does the hard part prove?

When an example feels expensive to arrange, run, explain, or maintain, ask which part of the promise justifies that work.

Suppose a change to sorting breaks twenty examples. Did people complain that names jumped around on refresh? Show two guests, return the same records in reverse order, and check that both guests kept their places. A stable order by signup date could work just as well as alphabetical order.

A host looking up guests by surname on paper needs alphabetical order. Choose guests who signed up in a different order. Could you ask for the sorted list directly? If the host reports that printing drops a guest at a page break, keep the trip through printing and check the guests on both sides of the break.

If a decision is difficult to exercise directly, describe the interface that would help, the work it would save, and the interactions that would still need checking. Leave production design changes to the team.

## Make the phases tell the story

A host wants each guest invited once, even when lists overlap. Guests can share a name. Each has a distinct address.

- **Setup** establishes the relationships. Put `alex` on both lists. Add `otherAlex`, a guest with the same name and a different address, to just one. Give this scenario a fresh recording mailer.
- **Exercise** shows what the host does. Pass both lists to the invitation service in one call. Let the service decide who gets mail.
- **Verify** shows what happened to each guest. Compare the recorded addresses with the two guests’ addresses, keeping duplicates and ignoring order. A total of two would pass if both invitations went to `alex`. A set would hide an extra invitation.
- **Teardown** releases resources the scenario acquired. An in-memory list needs no cleanup. If the example opens a mail server, pair acquisition and cleanup through the supported lifecycle. Leave shared mock, global, and timer restoration in existing runner hooks.

These phases describe the example in any language. Follow the project’s runner, assertions and conventions. Introduce Testmints only when asked.

### Can you tell the same story from the name and the body?

Predict the behavior from the name in its suite. Then cover the name. Could you recover “guests on overlapping lists each get one invitation” from the body? Do the lists actually overlap?

Use the caller’s words. Follow local naming conventions and consider leading with the input or starting condition that distinguishes neighboring cases. Let the suite carry what they share.

Favor realistic use, then brevity. Keep registration, the action and decisive details visible when extracting helpers. Refer to values through their owner. Snapshot evidence before a call that could mutate it.

### What can you already trust?

Suppose the team checked the mailer’s `sentTo` helper against actual deliveries. It records one address per delivery. Use it. Using it in real scenarios builds further confidence in it.

**If the promise were broken, would the helper show it?** Revisit that question when either changes. If `sentTo` starts returning distinct addresses, it can still tell you who got mail, but it hides duplicates. If the host now wants personalized greetings, even the original helper can’t tell you which greeting went to each guest. Inspect the messages.

### Did you observe the right call?

Await the action’s completion handle. If none exists, use a bounded wait for a live condition. Advancing fake time can leave I/O pending. Retry only the observation. Sending again could create the very duplicate you’re investigating. To rule out late duplicates, observe through completion.

For expected failure, capture the outcome of the specific call and make unexpected success fail the test. A setup failure could otherwise pass for a rejected invitation.

## Check that the evidence can fail

**Which assertion fails, and why?** Look for a shortcut or misunderstanding a maintainer might reasonably introduce. If someone deduplicated guests by name, which address would go missing? Reordering deliveries should leave this example green.

**Would verification pass if you skipped the action?** Make an expected change visible. For a promise of stability, show the action ran. Skipping the upload retry would leave the bytes intact but produce no conflict.

To show that an action is suppressed, give it a chance to happen. Advance to the next polling deadline after unmount. Could a pending request or another rule independently prevent the poll?

For regressions, look for the same assertion failing with the bug and passing with the fix. You can reproduce it before the fix or later against the buggy revision. A compilation error leaves the assertion untested.

For a new or changed rule, try the prior behavior or a small reversible fault when practical. Check why the assertion fails, restore any temporary change, and confirm the test passes again. If the real boundary is unavailable, record the limitation and the nearest representative evidence.

## What would another case teach us?

Consider the whole suite. If the invitation test checks only totals, strengthen it to check each address. Once it distinguishes both guests and catches duplicates, what would a second same-name example add?

A list accepts up to 50 guests. Changing the rejection rule from `size > 50` to `size >= 50` still lets 20 through. A passing example with 50 shows exactly what “up to” means.

**Does that need a new test?** If 20 stands for any valid list, try 50 in its place. If 20 also demonstrates a small-group discount, preserve that evidence. For uniform input-to-outcome mappings, use named, branch-free case tables with fresh mutable collaborators per case. Usually skip cases that serve only to increase coverage or would require inventing a special branch to make them fail.

Follow the team instructions you’ve been given and their linked guides. There’s no need to search for more rules. For routine choices, pick a representative value and move on. If a convention makes the feature harder to see, show the team where it gets in the way. When a choice would substantially change the suite, explain it and suggest where to record it.

> The guide covers naming and leaves case selection open. I’d give each documented limit an example because readers need to know whether the endpoint counts. I’d add that preference to the testing guide.

## Library references

For syntax, lifecycle, or adoption details, use the reference that matches the project’s library and check the version in use. For other implementations, use their documentation and tests.

- [Kotlin Testmints](references/kotlin.md)
- [JavaScript and TypeScript Testmints](references/javascript.md)

For more on the design, read [The Quality of Test](https://github.com/robertfmurdock/robertfmurdock.github.io/blob/master/_posts/2020-04-24-TheQualityOfTest.md) for the testing priorities and [The Flavor of Mint](https://github.com/robertfmurdock/robertfmurdock.github.io/blob/master/_posts/2020-04-28-TheFlavorOfMint.md) for how executable phases support them.
