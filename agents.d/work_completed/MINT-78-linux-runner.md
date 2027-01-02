# MINT-78 — Investigate Linux runner shutdowns

## Goal

Determine whether memory or disk pressure accompanies the hosted runner
shutdowns and whether reducing Gradle concurrency keeps the Linux build running.

## Flow

On a push, inspect the Build step for memory, swap, workspace disk usage
and the ten largest processes by resident memory every 15 seconds.

## Constraints and acceptance evidence

Limit the experiment to the failing assemble and check invocation. Preserve
Gradle's exit status. Samples may miss brief spikes. A passing run alone
cannot establish the cause.

## Plan

1. Cap Gradle workers and log resource usage during the build.
2. Compare the last samples and cache hits on the next hosted build with
   the [failed run](https://github.com/robertfmurdock/testmints/actions/runs/53176028234).
3. Compare one worker with two under similarly low task cache reuse.
   Check elapsed time and the largest resident processes before deciding
   whether to keep the limit.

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
- 2027-01-01 — Compared the monitored Build step on three master pushes.
  Counted `FROM-CACHE` once per task path among the 1,855 paths logged
  in all three steps. Available memory and swap are in MiB.

  | Run | Cache hits | Minimum available | Last available | Last swap used | Free disk |
  | --- | ---: | ---: | ---: | ---: | ---: |
  | [Passed](https://github.com/robertfmurdock/testmints/actions/runs/53237485691) | 2 | 348 | 2,363 | 3,071 | 75 GiB |
  | [Passed checks, npm confirmation failed](https://github.com/robertfmurdock/testmints/actions/runs/53241824049) | 70 | 2,797 | 2,802 | 196 | 76 GiB |
  | [Runner shutdown](https://github.com/robertfmurdock/testmints/actions/runs/53245462725) | 1 | 168 | 168 | 3,071 | 76 GiB |

  The last sample on ab28758b preceded the shutdown signal by 3.8 seconds.
  Available memory fell from 1,379 to 920 to 168 MiB in the last 30 seconds.
  GitHub reported cancellation during `:checkRelease` for 12.9.6-SNAPSHOT.
  No release step ran. No kernel out-of-memory event appeared in the log.
- Reduced the outer `:checkRelease` invocation to one worker to limit
  overlap between compilation, tests and nested builds. Nested Gradle
  invocations still have their own worker limits. Left comparison and
  publication alone. Sample PID, parent PID, RSS in KiB and process name.
  Recognize common JVM roles without printing arguments.
- Parsed the workflow and ran its Build script under Bash with a Gradle
  stub in a network-disabled Ubuntu container. Checked the snapshot
  arguments, two samples in 16 seconds, JVM identification, omission of
  a sentinel argument, exits 0 and 42 and cleanup of the monitor's sleep.
- On macOS with JDK 21, `./gradlew --max-workers=1 :checkRelease
  --no-configuration-cache -Pversion=12.9.6-SNAPSHOT --no-daemon` passed
  in 3m 7s, including root check. Gradle executed 755 tasks and reused
  735 up-to-date results. The dashboard reported 1,282 passes. This
  checks the graph locally and does not reproduce hosted memory limits.

- 2027-01-02 — The [one-worker run](https://github.com/robertfmurdock/testmints/actions/runs/53247583715/job/164897138547)
  passed in 10m 36s with 931 MiB available at the low point. It reused
  one of 1,857 comparable tasks, like the two-worker shutdown. Both
  filled swap. MINT-84 keeps the single worker and removes the temporary
  sampling loop to restore a direct Gradle check.

## Outcome

Two workers can complete the build but did not prevent another shutdown.
The samples point to memory pressure. Full swap also occurred on a green
run. Keep one worker based on the matched low-reuse run. The evidence does
not establish the cause of the shutdown.
