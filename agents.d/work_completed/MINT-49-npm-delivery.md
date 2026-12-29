# MINT-49 — Deliver npm from the Linux Gradle build

## Goal

A stable master release should confirm the verified npm package even when
registry visibility lags the upload.

## Flow

Verify a candidate before tagging. After release, distribute those bytes from
Build Linux. Allow a maintainer to retry just that artifact on master.

## Constraints and acceptance evidence

The original consumer install checked the candidate before publication. It
could not catch a registry that accepted the upload but served stale metadata
for longer than 145 seconds. The [publication tests](../../javascript/test/npm-publication.test.mjs)
now require success after five simulated minutes with exactly one upload.
A stalled read must use only the remaining time. Local tests cannot prove
hosted OIDC or measure real npm propagation.

## Plan

1. Compare the failure with the three existing release flows.
2. Integrate Gradle delivery, rehearse propagation delays and verify the build.

## Execution log

- [Build 52416316178](https://github.com/robertfmurdock/testmints/actions/runs/52416316178)
  reported success uploading 12.8.8 at 00:36:58 UTC and failed at 00:39:24
  waiting for latest. The 30 reads allowed just 145 seconds of sleeps.
  npm now reports latest 12.8.8 and its integrity matches artifact 18102026673.
- Original testmints-js polls the exact version 60 times. Dashboard bounds
  reads and backs off from 5 to 15 seconds within 15 minutes. Tools checks
  staged bytes against version integrity in its Gradle distribution task.
- Moved npm delivery to a Gradle task after the release step. Kept it out
  of release finalizers so a failed release cannot trigger an upload.
  Build Linux now has job-wide OIDC. The delivery step unsets the GitHub,
  signing and Sonatype variables before invoking Gradle. Recovery uses
  master tooling and the original verified artifact and commit.
- Rehearsed the new task using the retained 12.8.8 candidate and real 12.8.7
  baseline with stubbed writes, reads and time. A 503 and five minutes of
  stale metadata led to one upload and success. A wrong digest failed on
  sight and stale metadata timed out at 900 seconds, each with one upload.
  A live read with writes blocked recognized 12.8.8 and skipped uploading.
- Parsed the workflow, syntax-checked its Bash steps and ran the delivery
  guard in a disposable clone. The original annotated tag selected 12.8.8
  and the parent commit was rejected. Checked the publishing guide links.
- Stopped two stalled Playwright cache attempts. A fresh JDK 21 Gradle
  process ran `:javascript:check --no-daemon`, including npm run check
  with 177 passing tests across 16 files.
- Root `./gradlew check -q --console=plain --no-daemon` and
  `git diff --check` passed. No live publication or hosted retry was run.

- 2026-12-29 follow-up review — The first rehearsal lived only in a
  temporary script. Moved upload and confirmation into the [registry
  module](../../javascript/scripts/npm-registry.mjs) and exercised it through
  TestMints and Vitest with simulated time, fetch and upload. Run from
  javascript with `npm test -- test/npm-publication.test.mjs`.
- In a disposable copy the old 30-read loop failed the delayed success
  assertion at 145 seconds. Duplicate uploads and accepting an error response
  with matching metadata also failed the test. Removing the identity or
  integrity checks let an invalid response through and failed its example.
- Fresh readers identified a gap in the final 15 seconds and a weak timeout
  observation. With instantaneous reads, a change at 14m50s was missed
  after the last poll at 14m45s. Poll every five seconds near the deadline.
  Verified that a request started at 14m55s aborts at 15m and a matching
  response arriving too late fails. Removing the per-request bound or the
  late-response check failed these examples. No exact millisecond tie
  behavior is promised.
- Repeated the CLI rehearsal with the retained 12.8.8 tarball. Local and
  recovery candidates confirmed after one simulated upload. Draft and
  mismatched GitHub assets stopped before npm. A conflicting npm digest and
  a stale registry at the deadline both failed without a second upload.

- The delayed-visibility example now includes a two-minute upload.
  Starting the deadline before upload failed that example. The final
  focused and root checks both ran all seven publication tests.
  `./gradlew :javascript:check --no-daemon` passed 184 JavaScript tests.
  `./gradlew check -q --console=plain --no-daemon` passed with 1,244 tests
  in the aggregate report. Verified local links and git diff --check.

## Outcome

The build checks npm latest and SHA-512 for up to 15 minutes after upload.
[MINT-50](MINT-50-gradle-release.md) moved the separate delivery step into
the root release task and replaced Actions artifacts with GitHub release
assets for npm recovery.
