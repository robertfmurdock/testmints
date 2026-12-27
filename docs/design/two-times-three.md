# Why two times three is forty-two

*Reading TestMints from February 2019 through December 2026*

In one of my favorite [tests in this repository](../../plugins-test/mint-action-test/src/commonTest/kotlin/com/zegreatrob/testmints/action/ActionMintTest.kt), RoB Murdock asks for two times three and expects six. A little farther down the file he asks for two times three and expects forty-two.

The second test substitutes a dispatcher that has been told to return 42. It checks that the dispatcher received the multiplication exactly once, and that the caller got 42 back. Suppose some enterprising programmer figured out how to do the arithmetic locally. They could even call the dispatcher out of politeness and throw away its answer. Six would be right and the program would be wrong.

I like 42 because of how much explanation I just spent catching up with it.

That example dates to July 2023. I went looking for what changed when coding agents started contributing to TestMints. I expected to find a difference in how the authors wrote Kotlin. What changed most, I think, was the audience. Early TestMints goes to extraordinary lengths to make an example speak for itself. Increasingly the repository also has to teach a succession of strangers, some of them machines, how to judge whether the example is any good.

## The price of a pair of parentheses

The [README](../../README.md) makes an unusually specific complaint about blank lines. Use them to separate the phases of a test and you've spent them. Now what do you use to break up a long setup?

I can imagine dismissing this in a design meeting. I can also imagine reading the thousandth test in a large application and being quite irritated by the person who dismissed it. TestMints was [extracted from Coupling](https://github.com/robertfmurdock/testmints/commit/7644fc8). Its author seems to have taken his own small, recurring irritations seriously enough to find out what removing them would cost.

In March 2020 he [added an alternate way to write an asynchronous test](https://github.com/robertfmurdock/testmints/commit/1012b3e) to remove “one level of annoying parens”. Look at what he was willing to put on the other side of that exchange. There are two ways to supply a context, a coroutine scope, a class and an infix function passing a context and result along together. Years later the [Action Mint code generator](../../libraries/action-processor/src/jvmMain/kotlin/com/zegreatrob/testmints/action/ActionMintVisitor.kt) is still spending implementation effort on tiny distinctions in the way a person might want to write a call. You can pass an action to a function held in a variable, pass a function reference to `call`, or write `action.let(::capture)`. Each spelling gets a working example.

“Likes simplicity” would be a terrible prediction of what this programmer will do next. I'd bet on him adding an overload. He has a strong preference about **where the complexity should live**. He'll pay for it in a library he maintains to spare somebody writing a test a moment's interruption. Often, I suspect, that somebody was himself. He shipped IntelliJ live templates the day after the initial extraction.

There's a risk here. Kotlin already has a perfectly good `let`. A reader who knows Kotlin can reasonably wonder how an action just became acceptable to a function expecting a different type. The author [wondered too](https://github.com/robertfmurdock/testmints/commit/96459a9). “not sure if this is wise or unwise. we'll see how it plays out” is a remarkably candid commit message for an experiment in what a familiar word should mean. I find that willingness to ship a question attractive. I'd be less enthusiastic if I had to explain the answer to a new teammate.

## The failure that got away

On the first day of the repository, RoB [rearranged a test](https://github.com/robertfmurdock/testmints/commit/0bce510) “to look more like real usage.” The test was supposed to show that a failure in verification reaches the caller. He took the pieces of a mint scattered across a test and a `try` block and put them together in a little function ending in `verify { fail("LOL") }`.

It reads beautifully. It also passes if the library swallows the error. The only assertion is inside the catch.

The [very next commit](https://github.com/robertfmurdock/testmints/commit/aa3c630) adds an explicit failure for getting past the call. In [2020](https://github.com/robertfmurdock/testmints/commit/c609887) the test itself becomes a mint. It captures the exception as the result of exercise and checks its message in verify. Unexpected success produces null, which can't equal “LOL”. [It's still there](../../libraries/standard/src/commonTest/kotlin/com/zegreatrob/testmints/TestMintsTest.kt).

I had to revise my first explanation of this history. I was going to give the human credit for making the example legible and the agents credit for asking whether the example could fail. The interval between those two concerns here was one commit in 2019.

There's a more interesting tension. A test of verification now depends on verification working. If the library simply stopped running every verify block, the outer assertion would disappear along with the inner one. Other evidence matters. RoB himself [called out the circularity](https://github.com/robertfmurdock/testmints/commit/43102b0) of testing TestMints with TestMints. He went ahead. Every day he used the library this way he got another chance to learn whether it was pleasant to live with. An independent harness would have given him a better witness to some failures and a worse seat for that particular experience.

That wager helps explain a small exchange seven years later. The [first Codex commit](https://github.com/robertfmurdock/testmints/commit/523912c) records RoB describing a test name as a “verbal checksum”. Codex turns that into an exercise. Read the name and predict the body, then hide the name and try to recover it. Half an hour later a [commit under RoB’s name](https://github.com/robertfmurdock/testmints/commit/42ff1ee) changes `hasEasyCallFunctionForWhenThereIsNoInput` to `argumentlessCallReturnsTheStubbedValue`.

The new name makes a promise I can check. The old one tells me why somebody bothered to write the function. I prefer the new name. I'm glad I got to read the old one.

## Where the agents looked

Much of the early Codex work is a sustained tour of Gradle. Of the 71 Kotlin files under the libraries' production source sets in the November snapshot, 60 survive byte for byte. Of 32 Kotlin Gradle scripts across the repository, five do. If you learned TestMints by reading the little spy, the string differ, the template machinery and the action interfaces, you could come back after this burst of activity and reasonably ask what everyone had been doing.

One answer is [changing `Copy` to `Sync`](https://github.com/robertfmurdock/testmints/commit/43041a1). Yesterday's test produced a report. Today the test is gone. Copy today's reports over yesterday's and the old one can still be sitting there, looking just as authoritative as its neighbors. Synchronizing the destination lets a file disappear. The same patch teaches Gradle about sources and versions that can change the result of a plugin test even when the test itself hasn't changed.

That's the sort of agent contribution I came to appreciate most. Walk far enough from a perfectly good assertion and you can find a way for its apparent success to mean very little. Someone has to be interested all the way out to the directory where the reports land.

The history is less reassuring about publication. Follow the December signing work through [the first expiry check](https://github.com/robertfmurdock/testmints/commit/3c1ea0b), the switch to GPG, inspection of the secret key, a temporary home, a shorter path, and eventually [isolation of the fixtures from CI credentials](https://github.com/robertfmurdock/testmints/commit/e505743). Each repair sounds reasonable. Read in succession, they make me wary of how easily I can mistake a succession of small, well-named changes for steady progress toward a working release. The early human history has its own wonderfully public sequence of guesses about Bintray and native builds. The difference is partly literary. “Trying to add a mac build for multiplatform purposes... part two” tells me at once how provisional my confidence should be.

I'd hesitate to turn that into a theory of machine temperament. The agents inherited a mature multiplatform library and got a lot of build work. RoB had the luxury and the burden of deciding what the thing was going to be. And the one Claude-attributed change, co-authored with RoB, is a [bounded retry for dependency updates](https://github.com/robertfmurdock/testmints/commit/ab0307c). I can't infer a Claude style from that.

## Who gets to say the test failed?

The best collaboration I found concerns a line of code that was in almost the right place.

In November's standard executor, the library carefully collected failures from verification and cleanup. Just before handing them to the caller it called `reporter.teardownFinish()`. If the reporter threw, there went the carefully collected failures. Earlier, a throw from `teardownStart()` could prevent explicit teardown from running at all. The [September investigation](../../LIFECYCLE_HARDENING_LOG.md) had already identified reporter policy as an open question.

The [December work](../../agents.d/work_completed/MINT-16-reporter-failures.md) gives an answer with consequences. A reporter can complain, even with an assertion error, and a passing test stays green. Anyone relying on a reporter to enforce a rule has just lost that power. The interface looks the same. The authority attached to it has changed.

What sold me on the work was the choice of witnesses. The tests check which cleanup ran, which original exceptions survived, and where the reporter's own complaint went. Then the collaborators went outside TestMints. The investigation records deliberately failing a consumer's verification and breaking two reporter callbacks. On JVM and Node they checked what the runner wrote to XML and what appeared on standard output.

Here, finally, is an answer to the little test that says “LOL”. Let the library demonstrate how it feels to use the library. When the question is whether it can tell you that it failed, go ask someone else who was in the room.

A smaller detail changed my view of what it means for an agent to respect an existing design. Since [June 2020](https://github.com/robertfmurdock/testmints/commit/37475c2), the standard executor has kept a Boolean to check that a custom wrapper actually ran its test. A wrapper that calls the test zero times is an error. What about twice?

The new timer counts. On the second call it gives up on producing a single measurement. The [test](../../libraries/standard/src/commonTest/kotlin/com/zegreatrob/testmints/MintTimingsTest.kt) checks that both visits happened, first and second, and that the list of timings is empty. It would have been awfully easy to “strengthen” the old Boolean into a requirement that every wrapper call its test exactly once. That would have made the timer's job easier by taking something away from the programmer. Of all the decisions in the recent code, this is the one I most hope a future contributor will imitate.

## Seven hundred milliseconds

In the [last commit I reviewed](https://github.com/robertfmurdock/testmints/commit/19bab7b), credited to Codex and RoB, a [test of the new comparison tool](../../plugins/mint-logs-plugin/src/test/kotlin/com/zegreatrob/testmints/logs/RunsTest.kt) cuts setup from 800 milliseconds to 100. Exercise goes from 20 to 720. The saving is zero.

There's 42 again. Pick numbers that make the tempting interpretation come out wrong. A tool that congratulates you on faster setup can tell the literal truth and leave you believing something false.

I like this test very much. I also think it's trying to do too much. While the 700 milliseconds are changing hands, another suite gains a failed test of the same name, the order changes, and a neighboring test gets slower by one nanosecond. The assertions depend on the order of the rows and the precise typography of a line of output. There are reasons for each choice. They show that the tool matches the right tests and can display a small change. But cover the method name, as the [current guidance](../../skills/testmints/SKILL.md) suggests, and I'm much less sure which of those facts I'd put in the name. I'd keep the wonderfully economical arithmetic and give it a little more room.

It would be convenient to blame the agent for the crowded example. The old [string difference tests](../../libraries/mindiff/src/commonTest/kotlin/com/zegreatrob/mindiff/StringDiffTest.kt) also care about punctuation, line position and even a trailing space. Sometimes the text is the product. And Git can't tell me who asked for that nanosecond.

What I can see is a change in the accounting. The [comparison investigation](../../agents.d/work_completed/MINT-20-compare-runs.md) prices the feature at 497 production lines and tries the cheap alternative of timing two calls by hand. For one known suspect, the cheap alternative works. For a whole suite, the authors decide to carry the 497 lines. It's the old bargain over a pair of parentheses, this time with a receipt. Nobody yet knows how often anyone will come to collect the saving.

## What I would miss

Between the two snapshots Git counts 3,571 added lines in Markdown files. About three fifths are in the archive of completed work cards. Some of those lines let me distinguish what RoB said from what an agent understood him to mean. Some repeat information I could have got more quickly from the code. And some preserve information the code could never give me.

My favorite of the last kind is a [failed attempt to compare two versions of the testing advice](../../agents.d/work_completed/MINT-15-guidance-pilot.md). Both reviewers found the same repair. The question had practically given it away, and the reviewers had inherited instructions they were supposed to be evaluating independently. The authors retired the exercise. What they wished they'd tested was whether a reviewer could recognize when to leave a working test alone.

That is a difficult thing to learn from Git. We have an excellent record of every occasion on which somebody decided to change something.

RoB [described the danger](testmints-skill/rob-log.md) of tests that break so often during ordinary improvements that changing the expectations becomes routine. Eventually someone will change one that mattered just as casually. I think the same danger applies to advice. If I have to agree to enough sensible propositions before I can get on with reading a test, I'll get very good at agreeing. That's a poor substitute for noticing the one thing in front of me that ought to bother me.

So I'd miss the record of the failed experiment. I'd miss the independent witness in the runner output. I'd miss the habit, visible in the earliest commits, of treating a passing irritation as a possible design discovery. And I'd especially miss the freedom to put 42 where six should go and trust the reader to enjoy figuring out why.

What I learned from reading these together is where I'd spend the next paragraph of explanation. The multiplication test can look after itself. Tell me why a reporter lost the right to fail a build. Tell me about the cheaper thing you tried. Tell me what made you change your mind. Those are the parts I couldn't get back by reading the code twice.

---

### A note on authorship

I compared `14aa417` (November 12, 2026), the parent of the [first explicitly Codex-attributed commit](https://github.com/robertfmurdock/testmints/commit/523912c), with `19bab7b` (December 26), and traced examples back through the earlier history. I inventoried source, tests, scripts and workflows across the trees and read selected changes closely. The file counts compare identical contents at the same path, counting `.kt` files in `libraries/*/src/*Main/` recursively and `.kts` files repository-wide.

This is a boundary in attribution. The earlier tree already contains a skill and investigation logs. Automation predates it by years. Of the 94 later commits, 63 carry a Codex name, one carries Claude's, and 21 of those 64 explicitly credit RoB as co-author. Even the first Codex commit quotes a conversation with him. I read the credits as evidence of participation and used the recorded conversations where an individual's reasoning mattered. The judgments about taste are mine.
