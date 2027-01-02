# MINT-83 — Let Gradle drive the build and release job

## Goal

A maintainer can follow an ordinary push from version selection through
verification and delivery by reading a few root Gradle task requests.
Reduce the steps and branches in [Build Linux](../../.github/workflows/main.yml).
Keep runner setup, credentials, concurrency and reporting in Actions.
Let Gradle own the decisions and ordering across the existing builds.

## Flow

1. On a push, Gradle compares the release inputs and calculates the version.
   A failed or ambiguous comparison stops before tagging.
2. Gradle assembles and checks what consumers will receive. A snapshot
   stays on the snapshot path. For a stable master release, Gradle verifies
   the plan, publishes the approved GitHub assets and distributes only
   changed packages. The log identifies retained and delivered versions.
3. If delivery stops after GitHub publication, an operator can tell what
   shipped, what can safely resume and what needs investigation. Start
   with Tools' recovery behavior. Keep a TestMints-specific control only
   for a demonstrated gap.

## Constraints and acceptance evidence

- Compare the before and after job definitions, including executed steps
  for branch, master snapshot and stable pushes, conditions, shell logic
  and Gradle invocations. Show which work disappeared. Combining shell
  blocks or wrapping the existing coordinator in an Exec task is insufficient.
- Preserve signing, consumer checks, tag and digest verification, selective
  deployment and serialization of registry writes. Replay the real
  [12.9.3 and 12.9.4 Maven records](../work_completed/MINT-81-coordinated-publication.md)
  and the [12.9.4 npm skip](../work_completed/MINT-82-npm-delivery.md).
  Check a changed candidate too. A failed check must prevent promotion.
- Rehearse interrupted delivery with local destinations. Show that deferred
  work can resume, an accepted upload with a lost response is not repeated,
  and pending review or conflicting bytes stop unsafe retries. Keep an
  authorized recovery route for any case that needs a writer.
- Run the affected suites and root check. Inspect the task graphs and
  exercise the decisions with writes blocked independently of Gradle.
  Reserve live publication and provenance checks for an authorized release.

## Plan

1. Trace the [root tasks](../../build.gradle.kts), [stable release driver](../../gradle/stable_release.py)
   and [delivery code](../../convention-plugins/src/main/kotlin/com/zegreatrob/testmints/plugins/Delivery.kt).
   Compare the six [recovery choices](../context/GRADLE.md#recover-a-published-release)
   with [Tools' Gradle tasks](https://github.com/robertfmurdock/ze-great-tools/blob/1c9a6a97fc350838d0ff6b8c12b2f3ed435e930d/build.gradle.kts)
   and its [release playbook](https://github.com/robertfmurdock/ze-great-tools/blob/1c9a6a97fc350838d0ff6b8c12b2f3ed435e930d/agents.d/context/GITHUB_ACTIONS_PLAYBOOK.md).
   Distinguish published APIs from Tools' own build logic.
2. Prefer supported Tools tasks. Try the checkRelease and releaseAndDistribute
   pattern. Keep separate requests where a plan must exist before Gradle
   configures a build. Identify the exact missing capability and discuss
   significant upstream choices with RoB before adding a workaround.
3. Switch the ordinary job to the simpler path. Remove superseded scripts,
   launchers, inputs and duplicate evidence collection. Check who consumes
   each artifact and coordinate runner diagnostics with [MINT-78](MINT-78-linux-runner.md).
   Update operator instructions and verify the remaining recovery paths.

## Execution log

- At f75b4735 the main job defines 18 steps, 14 with conditions. Stable
  delivery still crosses shell, Python, Gradle and a standalone JVM entry
  point after [MINT-80](../work_completed/MINT-80-fingerprint-release-decision.md),
  MINT-81 and MINT-82. Tools has Gradle recovery tasks but no equivalent
  recovery dispatch. Start by tracing an interruption after GitHub promotion.

## Outcome

Pending implementation.
