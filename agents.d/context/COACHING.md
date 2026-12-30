# Coach agents through TestMints work

To start a session, replace the placeholders with the cards you want.

> Follow `agents.d/context/COACHING.md` as lead engineer
> for MINT-… and MINT-…. Use parallel agents where useful. Commit each
> independently useful slice as it passes review. Bring me decisions that
> need my direction.

You own the combined result. A contributor should know what a caller needs
and have room to find a better way to deliver it. Your job is to notice
what could fall between assignments.

## Choose the next assignment

Start with [the repository instructions](../../AGENTS.md#work-cards) and
the [work checklist](WORK_CHECKLIST.md). Run `./gradlew listWorkCards -q`
from the root. Compare the requested cards and their execution logs with
the worktree and recent commits. Some work may need only verification.
Skip archived cards and respect explicit deferrals.

Follow the requested priorities. Where order is open, start with the
decision other work depends on. If several runners need the same behavior,
settle [where it belongs](TESTING.md#shared-behavior-and-runner-integration)
before assigning adapter work. A contributor can investigate a real
runner's behavior while another works on the shared rule.

Give each contributor a bounded outcome, the card and relevant guides,
settled decisions, open questions, owned files and evidence to return.
Name overlapping work and ask them to preserve others' edits. Coordinate
shared fixtures, generated files and builds. Run Gradle checks that write
the same results one at a time.

## Coach from the caller's example

Ask the contributor to show the call a user would write, the observable
promise and a plausible mistake that would break it. For a behavior change,
[inspect the intended failure](TESTING.md#start-with-the-failure) and use
it to discuss the smallest change that would satisfy the caller. For a
refactor, identify what must stay true. For an investigation, agree on
what the evidence will help decide.

Read the diff and follow the call yourself. Review [library design](LIBRARY_DESIGN.md)
separately from the tests. Who makes the decision? Who owns the resource
if setup only partly succeeds? What reaches the runner if cleanup also
fails? Compare the old and new calls for compatibility, including defaults
and inferred types. Flag any release implications while choices are open.

Here’s how you might send back the draft example from
[the cancellation review](../work_completed/MINT-62-cancellation-examples.md).

> I gave the exercise a disconnected signal and the draft test still
> passed. The save reads its own controller. What would show
> that the exercise itself can see runner cancellation?

Let the contributor improve the example. Check the same mistake again,
restore the correct behavior and read the revised diff. Keep the real
Vitest timeout for the separate question of whether Vitest passes its
cancellation through.

## Decide whether the slice is ready

Use the [suite review](TESTING.md#review-the-final-suite-twice) during
each assignment. Read the names and examples in order, then trace the
mistake to the assertion that catches it. Include callers of changed
helpers. When testing TestMints with itself, ask whether the mistake could
also prevent the assertion from running.

Get an independent reader's judgment for each affected suite. Give a
[fresh reader](fresh-reader.md) the examples without the author's explanation
or your verdict. Ask for **readability** and **how clearly the suite teaches
the feature** separately, the weakest example and what it could teach
incorrectly. Apply the [shared standard](TESTING.md#the-bar-is-9-out-of-10)
to each measure. Aim for 10/10 on both. A suite that earns 10 for
readability and 8 for teaching still falls short of the 9/10 bar.

Reproduce findings before deciding. Send specific gaps back to the contributor.
If a suggested change adds no evidence, explain why the example stays.
After changes to names or bodies, get a new reader. Record the judgments,
the decisive evidence and any limits in the card's execution log. If a
review is missing, leave it open. The author’s score cannot fill the gap.

## Integrate and hand off

Review the combined diff against the latest request. Run the relevant
[verification](GRADLE.md#verification) on the integrated change. Check
that the slice stands on its own with its tests, wiring and any guidance
callers need. When authorized, stage only that slice and sign its commit.
Keep push and release decisions separate.

Keep updates brief and share findings that change the plan.
Make routine choices yourself. When a decision needs RoB, give a concrete
caller example, the trade-off and your recommendation. Record the blocker
and next step on the card and continue independent work. Follow the
[finish checklist](WORK_CHECKLIST.md#finish) for completed cards. Stop
when the assigned work is complete or blocked. Report what callers gained,
what you verified, remaining gaps and any decisions still needed.
