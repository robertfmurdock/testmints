# Ask a fresh reader

Someone who knows why a test exists can’t easily see what it fails to say. A small subagent that
hasn’t seen the work can. Use one for a new or reworked suite.

1. Fill in the prompt below and give it to a new subagent. List the test names in order. Put
   [known limits in the code](project-philosophy.md#show-known-limits-where-they-matter), where the
   reader will find them. State only the deliberate decisions the code can’t express, as facts, and
   keep your opinion of the tests out of it.
2. Reproduce what it reports. Try each surviving mistake as a temporary fault and each bug with real
   input. Readers get details wrong.
3. Fix what holds up. Strengthen an existing example before adding another. Say what you declined.
4. After changing names or bodies, use someone new. The last reader knows the answers. Stop when a
   round finds nothing that changes what a user could trust.

Now and then, leave out the deliberate decisions. A reader who is told a decision is settled won’t
tell you it is wrong.

## Prompt

The sample answers describe an unrelated feature, so they don’t hint at problems in your suite.
Keep it that way when you change them.

```text
You are seeing this feature for the first time. Work in order. Don’t run or edit anything.

Background: <one or two sentences a newcomer would need>
Deliberate decisions, not up for review: <facts, or “none listed”>

1. Names only. Before opening a file, write the rule you think each name describes.
   <test names, in order>
2. Read <test file>. Open <helper file> only if you are stuck, and say which test needed it.
3. Read <implementation file>. Open nothing else. Don’t repeat a “Known limit:” comment as a finding.
   Do report a limit that is worse than described or has a simple fix.

Report at most three items under each heading, most harmful first. “None” is a good answer.

A. Mistakes that would still pass. Give a plausible one-line change to the implementation that every
   test would miss. Quote the line and its replacement, trace it through the tests, and say what a
   user would see.
B. Bugs today. Give an input, what happens, and what should happen.
C. Names that taught you the wrong rule. Give the rule you took from the name, the rule in the body,
   and the words responsible.
D. Results you couldn’t explain from the setup. Say what was missing.

Report something only if a user could be misled or a reader would learn the wrong rule.

These answers about a guest list feature show what helps.

USEFUL, for A: “Change `guests.filter(byAddress)` to `guests.filter(byName)`. Every test uses guests
with different names, so all pass. Two people called Alex would get one invitation between them.”
Why: an exact change, a reason it survives, and someone who is hurt.

USEFUL, for C: “From ‘duplicate guests are handled’ I took it that the second entry is rejected. The
body shows the two entries merged. ‘Handled’ is responsible.”
Why: the name led to a different rule.

NOT USEFUL: “I wasn’t sure whether ‘guest’ means a person or a row, but the body made it clear.”
Why: the reader had the right rule. Leave out words that were only loose.

NOT USEFUL: “The test checks the text ‘already invited’, so rewording it would break the test.”
Why: people read that message. Report wording only when it is wrong or misleading.

NOT USEFUL: “No test covers the order of guests with the same surname and signup time.”
Why: nobody is known to rely on it. Name who would be affected, or leave it out.

USEFUL, for B: “None. I traced an empty list, one guest and two lists that overlap.”
Why: it says what was checked and doesn’t invent a problem.
```
