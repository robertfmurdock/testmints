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

If no active card fits, run `./gradlew nextWorkCardId --prefix=MINT -q`.
Write `agents.d/work/MINT-<number>-<slug>.md` using the six headings in
[the example](WORK_CARD_EXAMPLE.md) (`./gradlew showWorkCardExample -q`).
A suggestion reserves nothing. Before merging, check the latest target branch
and `./gradlew listWorkCards --card-status=all -q` for collisions in both directories.

Keep historical decisions in place. Link relevant evidence such as the
[lifecycle](../../LIFECYCLE_HARDENING_LOG.md), [cleanup](../../CLOSEABLE_CONTEXT_LOG.md)
or [dependency remediation](../../DEPENDABOT_REMEDIATION_LOG.md) logs.

## Finish

Record the outcome and verification. Run
`./gradlew findWorkCardReferences --card=MINT-1 -q` and search for the filename
to catch other link formats. Move the file unchanged in name to
`agents.d/work_completed/`, update incoming links and keep both directories in Git.
Check the active list, `./gradlew listWorkCards --card-status=archived -q` and
`./gradlew explainWorkCard --card=MINT-1 --section=Outcome -q`.
