# Working with MINT cards

Use JDK 21 and the wrapper at the repository root. All included builds share one
MINT sequence. These are manual tasks, independent of CI and releases.

## Resume

Run `./gradlew listWorkCards -q`. For a known ID, read the goal and execution log.
Substitute the real ID for MINT-1 throughout.

```sh
./gradlew explainWorkCard --card=MINT-1 --section=Goal -q
./gradlew explainWorkCard --card=MINT-1 --section="Execution log" -q
```

Omit `--section` for the plan, constraints and links. Continue from the last
verified step. Append decisions, commands, results and any remaining blocker
as you go. Leave a clear next step when pausing.

## Start

Before splitting work, ask **If every other proposed card were abandoned
tomorrow, would we still be happy to have completed this one?** Give each
card one useful outcome. One contributor owns delivery and verification
across the modules involved. Keep steps that only deliver value together
on one card.

Test the split against the next ordinary run. Can we use the change
by default and still handle every supported case? If the answer depends
on a second card or a one-off feature flag, keep those cases together.
Exercise the shared decision in normal verification. Gate external writes
on approval and use local destinations to rehearse them.

Aim for cards that can be played in any order. When two cards need the
same change, either contributor can deliver it first. Coordinate overlapping
edits and reuse the change and applicable evidence once it lands.

Before requiring an order, look for a smaller useful outcome or an existing
API that lets the work proceed independently. If a follow-up really must
wait, make **creating the follow-up card** a deliverable of the current
card. In its Plan, name the missing capability, why proceeding now would
be unsafe and what observable result will let the follow-up start. Leave
the follow-up out of the queue until then.

An experiment can earn its own card through what we learn. Describe the
idea, who would use it and what trying it could teach us. Test the behavior
the experiment promises while its longer-term value is still open. Record
what you learned, including any reason to discard the implementation.

If no active card fits, run `./gradlew nextWorkCardId --prefix=MINT -q`.
Write `agents.d/work/MINT-<number>-<slug>.md` using the six headings in
[the example](WORK_CARD_EXAMPLE.md) (`./gradlew showWorkCardExample -q`).
A suggestion reserves nothing. Before merging, check the latest target branch
and `./gradlew listWorkCards --card-status=all -q` for collisions in both directories.

Keep historical decisions in place. Link relevant evidence such as the
[lifecycle](../../LIFECYCLE_HARDENING_LOG.md), [cleanup](../../CLOSEABLE_CONTEXT_LOG.md)
or [dependency remediation](../../DEPENDABOT_REMEDIATION_LOG.md) logs.

## Scope and evidence

Use the existing six headings. Keep the detail proportional to the change.

- In Goal and Flow, name the caller, what they can do and the observable
  result. For an investigation, state the decision the evidence will inform.
  Separate findings and recommendations from decisions the maintainer made.
  A review request alone leaves adoption open.
- In Constraints and acceptance evidence, say what each important check
  proves and what it misses. For a defect, explain how it escaped and which
  assertion now catches it. Identify any needed external evidence early.
- Plan independently useful steps. Keep changes together when separating
  them would leave callers broken. Update the plan and execution log when
  evidence changes the approach. Record consequential mistakes and their
  corrections, including any remaining impact.

## Finish

Review the combined change across commits and uncommitted files against
the original goal and subsequent clarifications. Trace affected callers,
check for duplicated decisions and remove temporary scaffolding. For tests,
apply the [final suite review](TESTING.md#review-the-final-suite-twice).
After fixes, repeat affected reviews and [verification](GRADLE.md#verification).
Put lasting conventions in the relevant [repository guidance](../../AGENTS.md)
when in scope. Keep the card as evidence of what happened.

Before archiving, check the Plan for follow-ups. Create each newly playable
card using the implementation and evidence now available. Link it from the
current card's Outcome. If the findings made a follow-up unnecessary,
record why. For a longer sequence, leave each subsequent card to the
contributor who delivers its immediate prerequisite.

Record the outcome and verification. Run
`./gradlew findWorkCardReferences --card=MINT-1 -q` and search for the filename
to catch other link formats. Move the file unchanged in name to
`agents.d/work_completed/`, update incoming links and keep both directories in Git.
Check the active list, `./gradlew listWorkCards --card-status=archived -q` and
`./gradlew explainWorkCard --card=MINT-1 --section=Outcome -q`.
