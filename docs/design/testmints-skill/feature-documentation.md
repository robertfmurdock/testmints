# Tests as executable feature documentation

**A valuable feature deserves an executable example.** Writing one asks us to decide what we want future maintainers to preserve. Someone accepting a changed expectation should be able to say which decision they are reconsidering.

[The Quality of Test](https://github.com/robertfmurdock/robertfmurdock.github.io/blob/master/_posts/2020-04-24-TheQualityOfTest.md) puts actually detecting the loss of a feature first. That priority assumes we know which feature we want to keep. Choosing it is a design decision. A test can catch every change to yesterday’s output while leaving that decision a mystery.

## What made you want it to work that way?

[RoB describes a change of heart](rob-log.md#2026-12-22--what-makes-a-feature-valuable). You care enough to make the code work a particular way. Then you imagine writing the test and suddenly feel less attached to the idea. What changed?

Suppose you sorted a list of names alphabetically because the list kept jumping around between refreshes. Would you have been just as happy with a stable order by signup date? If so, refresh the list with the same records returned in a different order and check that the displayed names stay in place. If the request was to help a host find guests by surname on a printed list, a stable order by signup date would be a disappointment. Give the host guests who signed up out of alphabetical order and show the order you expect on the page.

An agent can invent a plausible host for almost any sorting decision. Look for the reason someone actually gave for the change. When all we know is that the code sorts alphabetically, the question of which behavior matters is still open.

### What feels expensive?

An agent can describe the cost of a proposed test. Perhaps it takes a page of explanation to justify one particular ordering. Perhaps a harmless change to the sort would require updating twenty unrelated examples. Trace that expense back to the original motivation. Which part of it requires that much precision?

Sometimes the conviction survives. If getting a guest list onto the screen takes a dozen steps just to check surname order, we may want an easier way to ask for the sorted list. If the host reports that a page break drops the last guest, printing across a page boundary may be worth every one of those steps. The cost helped us find the question. The host’s experience tells us which evidence to keep.

## What would it mean to accept seventeen?

Imagine a game where two creatures compete for one meal. A test expects the first creature to have twenty energy after three turns. Today it has seventeen. Should we accept the change?

Suppose we can account for every point. The creature started with ten, gained thirteen from eating and spent one each turn. Calling twenty `expectedEnergy` or spelling out the arithmetic might help us check the calculation. We still have to guess whether the author cared about the cost of movement, the value of a meal or who got to eat.

Now try this example.

> Fern is hungrier. Moss is closer. Both can reach the only meal this turn. When they compete for it, Fern gets the meal.

The little detail that Moss is closer gives another plausible rule a different winner. A maintainer who wants proximity to decide can explain exactly what will change for players. Someone reducing the nutritional value of a meal can leave the contest alone. If the feature is the energy gain itself, an exact before and after value with no competing costs would make a fine example.

A [test name](test-naming.md) might tell us that hunger decides. Can we recover that idea from the contenders and the outcome alone? Put the reader in a position to challenge the expectation, even when the name sounds convincing.

## Which changes deserve our attention?

Consider the final positions of a squad in a game. How precise should we be?

For replay, record a live game and compare the positions in playback with those observed during play. A single unit landing one square away merits investigation. Check that the squad actually moved, too. A live game and a replay with movement broken in both can agree perfectly.

For a journey through a gate, a player may take a different route after a change to movement. If yesterday’s orders fail, find the first difference and try orders a player could reasonably give today. A successful crossing by a new route preserves the feature. Discovering that the gate is now impassable is exactly the interruption we wanted.

The two examples give us a way to review the test itself. Imagine a change we would welcome and a mistake we would regret. What would the reader learn from each failure? Even a welcome change may deserve a conversation about its consequences.

## What does the suite teach its maintainers?

When ordinary improvements repeatedly require accepting new results, updating an expectation can become a reflex. The next failure might be the first sign that a player has lost something important. The habit we taught the team works against us just when we need their judgment.

Recording what happens today can be useful while investigating unfamiliar behavior. Before asking future maintainers to preserve it, consider what they could learn from a difference. Sometimes the lasting example is much smaller than the observation that led us to it. Sometimes an entire transcript matters to a downstream consumer.

The [shared skill](../../../skills/testmints/SKILL.md) should help reviewers explain that choice in the language of the feature. Leave room for the team to say “we used to want that, and we’ve changed our minds.”
