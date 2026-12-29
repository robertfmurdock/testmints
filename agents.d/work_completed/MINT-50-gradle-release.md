# MINT-50 — Make release own distribution

## Goal

A maintainer runs one root Gradle release to prepare, tag and distribute a
stable version. A failure creating the release must block registry uploads.

## Flow

Verify the npm candidate before tagging. Publish the GitHub release, then
deliver the applicable channels. Retry npm without starting another release.

## Constraints and acceptance evidence

The initial workflow ran a separate Gradle command after release. That
left callers of the [root release task](../../build.gradle.kts) without npm
delivery. A stable release graph must include verification and distribution
even during the Central quota pause. A snapshot must omit both. To check
failure handling, force each prerequisite to fail with `--continue` and
check that no registry writer runs. A dry run only shows task selection.

## Plan

Inspect Tagger, connect the actual publishers to release success across
builds, simplify CI and verify successful, failed and recovery paths.

## Execution log

- Reviewed Tagger 5.11.0 sources. GitHub and publish tasks are finalizers.
  Included builds can start before an aggregate root task's prerequisites.
  ze-great-tools passes a file collection with its producer across builds.
- Supersedes [MINT-49](MINT-49-npm-delivery.md). The
  root release now supplies the verified npm asset with githubReleasePublish
  as its producer to the included builds. Each registry task waits for this
  producer even if Gradle runs a finalizer after a failure. Gradle rejected
  a direct cross-build finalizer, so the root publish task schedules npm.
- Recovery selects a published GitHub release by version, replacing the
  run ID and expiring Actions upload. This path requires the new tarball
  asset and cannot recover old artifact-only releases. The existing 12.8.8
  package was already confirmed on npm.
- In a disposable clone with the quota pause lifted, an initial rehearsal
  missed one plugin staging task. Sonatype rejected the unauthenticated
  staging request with HTTP 401. No publication succeeded. Redirected
  Sonatype and npm to loopback in the clone, disabled remote tasks there
  and repeated offline with substitute actions and --continue.
- The successful graph reached npm and both builds' registry tasks after
  GitHub publication. Injected failures at verifyRelease, release,
  githubReleaseUpload and githubReleasePublish each failed the build
  without reaching any registry task. Dry runs confirmed snapshots omit
  npm and standalone npm recovery omits tag, pack and Maven publication.
- With the 12.8.8 archive, local Git refs and simulated gh, npm and time,
  both normal and recovery paths uploaded once and verified after five
  minutes of stale reads. Drafts and digest conflicts failed before npm.
  Wrong registry integrity and the 15-minute timeout failed after one upload.
- JDK 21 `:javascript:check --no-daemon` ran npm run check and passed
  177 tests. Parsed main.yml, syntax checked the shell steps, verified
  publishing guide links and ran git diff --check.
- The first full check failed compiling RunsTest during concurrent Gradle
  invocations. Isolated :plugins:mint-logs-plugin:compileTestKotlin --rerun
  and the subsequent ./gradlew check -q --console=plain --no-daemon passed
  without source changes. Stable release dry runs also passed with and
  without configuration caching.

- 2026-12-29 follow-up review — Checked the combined changes against
  [Build Linux](../../.github/workflows/main.yml) and both Gradle entry
  points. The push path calls release once. Only manual recovery requests
  `:javascript:distributeNpm` directly. Checked both card IDs against the
  active and archived lists and master at be6e4cfe. The regression tests
  and the release guard rehearsals are complementary. The normal suite
  does not create a GitHub release or exercise real registry writes.

## Outcome

A single versioned Gradle release now verifies, tags, publishes the GitHub
release and distributes to eligible registries. Hosted provenance and actual
registry publication remain untested. See the [release guide](../../javascript/docs/publishing.md).
