# MINT-85 — Rehearse stable publication on snapshots and unify release

## Goal

An ordinary snapshot build catches a broken publication plan, staged
artifact or consumer before the next stable release. One Gradle `release`
task handles snapshot delivery, stable publication and recovery of an
existing release.

## Flow

1. Keep the four phases from [MINT-84](../work_completed/MINT-84-check-and-release.md)
   in [Build](../../.github/workflows/main.yml). Run `determineReleaseVersion`,
   `planPublication`, `check` and `release` on pushes.
2. On a snapshot, use the verified baseline to plan and stage locally.
   Exercise the same artifact and consumer checks as a stable build.
   Only the existing snapshot destinations may receive uploads.
3. On a stable push, require successful checks and the approved archive
   before tagging. Publish to GitHub before distributing to registries.
4. On manual recovery, give the same `release` task the published release
   and its delivery history. Resume only the requested outstanding work
   without rebuilding, retagging or resubmitting accepted artifacts.

## Constraints and acceptance evidence

- Rehearse a change that advances one publication and retains another.
  Compare the plan and staged contents with the stable path for the same
  checkout and baseline. Include an unchanged snapshot. Demonstrate that
  a corrupt staged file fails verification before any upload.
- Snapshot rehearsal must work without production signing credentials.
  Keep rehearsal artifacts isolated from stable approval. No stable tag,
  GitHub release, production delivery status or stable registry write
  may result from rehearsal. Preserve stable signature and digest checks.
- Exercise failure paths with local destinations and recorded responses.
  Failed GitHub publication blocks both delivery channels. An npm failure
  leaves Maven eligible. Recovery respects pending and completed statuses
  and the [existing retry rules](../context/GRADLE.md#recover-a-published-release).
- Show the task graphs for all three modes and run `./gradlew check`.
  Record any stable-only checks and why they cannot run on a snapshot.

## Plan

1. Start with the snapshot skips in the workflow and [root build](../../build.gradle.kts).
   Fingerprint 6.2 expects a new stable candidate for coordinated planning.
   Try a prospective stable version for local rehearsal while preserving
   the actual snapshot version for delivery. Keep the separate plan and
   stage configurations where Fingerprint requires them.
2. Give `release` one owner across all modes. Express prerequisites with
   task dependencies and producer outputs. Remove task-name inspection
   and finalizers where ordinary dependencies preserve failure behavior.
3. Pass the candidate, baseline, approval and recovery evidence through
   typed Gradle inputs and outputs. Keep credentials and workflow inputs
   at the Actions boundary. Remove redundant environment handoffs.
4. Remove the expired January 1, 2027 Maven quota pause and its wiring.
   Retain recovery for releases already recorded as deferred.
5. Verify the scenarios above and update the operator guide. Leave upstream
   Fingerprint orchestration and broader terminology changes out of scope.

## Execution log

- 2027-01-02 — MINT-84 rehearsed a release with all 107 coordinates
  retained. Start with a mixed plan so a broken advancing path is visible.

## Outcome

Open.
