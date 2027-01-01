# MINT-78 — Investigate Linux runner shutdowns

## Goal

Determine whether memory or disk pressure accompanies the hosted runner
shutdowns and whether the Linux build completes with two Gradle workers.

## Flow

On a push, inspect the Build step for memory, swap and workspace disk
usage every 15 seconds alongside Gradle output.

## Constraints and acceptance evidence

Limit the experiment to the failing assemble and check invocation. Preserve
Gradle's exit status. Samples may miss brief spikes. A passing run alone
cannot establish the cause.

## Plan

1. Cap Gradle workers and log resource usage during the build.
2. Compare the last samples and cache hits on the next hosted build with
   the [failed run](https://github.com/robertfmurdock/testmints/actions/runs/53176028234).

## Execution log

- 2027-01-01 — Three failed attempts reused six Gradle task results each
  among tasks shared with the last green build, which reused 180. No
  explicit out-of-memory error appeared.
- JDK 21 `./gradlew check -q --console=plain --max-workers=2 --no-daemon`
  passed after a sandboxed daemon could not lock the Kotlin/Native cache.
- A Linux container probe exposed a lingering sleep process. Changed the
  exit trap to stop the monitor's entire process group.
- Replayed the parsed workflow step in Linux with a Gradle stub. Observed
  two samples in 16 seconds, preserved exits 0 and 42 and verified no
  running sleep remained after either exit.

## Outcome

Awaiting a hosted push build to evaluate the two-worker limit.
