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

- Used recorded GitHub responses and the verified 12.9.4 repository in
  an isolated checkout. An Action processor change advanced the processor,
  JVM publication, plugin, marker and BOM. Compared a 12.9.5 stable run
  using a local test signer with 12.9.5-SNAPSHOT using a disposable key.
  `diff` found identical `plan.tsv` and `staged.sha256`, including all
  474 payloads. The ZIPs carry different signatures.
- Moving the distribution finalizers out of the shared helper broke two
  TestKit scenarios. Kept the dependency on GitHub publication and the
  independent status and Maven finalizers together there. Tagger owns
  the stable release task and already finalizes it with publish. A direct
  dependency would cycle through GitHub publication. Snapshot and recovery
  use ordinary dependencies. Retained the explicit release guard because
  Fingerprint only exposes strict producer inputs for named requests.

- Fed an unchanged comparison to Tagger with recorded GitHub and registry
  responses. `determineReleaseVersion` selected 12.9.6-SNAPSHOT and
  verified the baseline. A separate `planPublication` at 12.9.4-SNAPSHOT
  against 12.9.4 used 12.9.5 and retained all 107 coordinates. Damaging
  the advanced processor JAR after producer staging failed the signature
  check before sealing, with no `github-stage` or `staged.sha256` left.
- Checked `release -PpublicationBuild --dry-run --continue` for each mode.
  These are dependency paths. Gradle prints included builds separately.
  - Snapshot: `verifyRehearsal` → Sonatype snapshot writers → `publish`
    → `release`, plus contribution data. No tag, GitHub, npm or status writer.
  - Stable: head and asset checks → tag → release → GitHub draft, upload
    and publish → npm attempt, npm status and Maven delivery. Only stable
    delivery can check the production signer, remote master, pushed tag,
    published assets and live registry acceptance.
  - Recovery: Maven uses `distributeMaven` → `release`. npm uses
    `prepareNpmRecovery` → `verifyNpmAsset` → `deliverNpmPackage` →
    `distributeNpm` → `recoverNpm`, then records outstanding status.
    A local `deliver` with completed history finished without resubmission.
- Local checks encountered npm and Kotlin/Native cache permissions, including
  a reused sandboxed daemon. Used a fresh JDK 21 process and writable caches.

## Outcome

Snapshot pushes now stage locally and exercise the packaged npm consumers.
A successful check records the version and ZIP digest. The snapshot writers
and stable tag require the corresponding evidence. Recovery retains the
deferred state without the expired pause.

JDK 21 `./gradlew check -PpublicationBuild -Pversion=12.9.4-SNAPSHOT
--no-daemon --no-configuration-cache --max-workers=1` passed in the isolated
checkout. The dashboard reported 1,288 passing tests. The convention suite
came from cache in that run and passed separately with 29 tests executed.
The GitHub failure and npm failure TestKit examples both passed. The deferred
recovery example now starts from the three historical statuses and checks
the exact uploads across two attempts. Core, Vitest and Playwright consumers
passed. The checked receipt matched the ZIP. In a separate fixture with a
copied receipt, `verifyRehearsal` rejected a modified ZIP and accepted the
restored bytes. Parsed workflow YAML and syntax-checked each shell step.
Hosted Actions, production signing and registry writes were not exercised.
