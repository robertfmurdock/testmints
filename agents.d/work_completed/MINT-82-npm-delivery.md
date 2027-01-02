# MINT-82 — Publish changed TestMints JS packages with the Tools npm plugin

## Goal

Use the shared npm plugin for package comparison and delivery. Consumers
should get a new npm version only when shipped content changes. A retry
must establish what happened to the first upload before sending another.

## Flow

Fingerprint the packed files locally. Install and exercise the candidate,
then bind its digest to the published GitHub asset. Compare against npm
and report the actual retained or delivered version. On recovery, use
the approved tarball from GitHub without rebuilding it.

## Constraints and acceptance evidence

- Reproduce the [12.9.4 skip](../work_completed/MINT-75-selective-libraries.md#outcome)
  against npm 12.9.1. Ignore the generated package version and top-level
  `devDependencies`. A changed export, executable bit or runtime file
  must count. Check whether switching manifest serialization would itself
  change the aggregate fingerprint before rollout.
- Keep local fingerprinting independent of npm registry reads. Preserve
  the isolated core, Vitest and Playwright consumers, tag-to-commit check,
  asset digest, public access and trusted publishing with provenance.
  Branch builds, snapshots and failed GitHub releases must never publish.
- Simulate acceptance followed by a lost response. Verify the exact target
  even if latest moved. Reject conflicting bytes. If the result is still
  uncertain, stop for investigation. Prove one submission across retries.
  Use local fixtures for writes and read-only checks against public npm.

## Plan

1. Compare [the package build](../../javascript/build.gradle.kts) and
   [current publishing contract](../../javascript/docs/publishing.md)
   with the [6.2 npm plugin](https://github.com/robertfmurdock/ze-great-tools/blob/6.2.0/tools/npm-package-plugin/README.md).
   Configure the field exclusions and compare old and new decisions on
   the same tarballs before replacing the manifest or comparison scripts.
2. Wire the verified tarball and approved SHA-256 through Gradle. Use
   `CHANGES` for fresh delivery and verification first for recovery.
   Preserve the [workflow](../../.github/workflows/main.yml) handoff and
   document how to authorize a retry after confirmed absence. Check
   registry propagation and integrity against current guarantees.
3. Remove redundant scripts and task wiring once parity is demonstrated.
   Run `npm run check` in JavaScript, then `./gradlew :javascript:check`,
   versioned `:javascript:verifyRelease` and the root check. Update the
   publishing guide. Confirm live provenance on the next authorized
   changed package release.

## Execution log

- [Tools #431](https://github.com/robertfmurdock/ze-great-tools/issues/431)
  shipped in 6.2.0. Tools exercised its batch API. TestMints delivers one
  package and already has an isolated consumer check to keep.

- Downloaded and authenticated the 12.9.4 GitHub tarball and the exact
  npm 12.9.1 tarball by the approved SHA-256 and npm SHA-512 integrity,
  respectively. Compared the same two tarballs with the existing
  `packageContents` comparison and Tools 6.2.0 `CompareNpmPackages`,
  ignoring the version and top-level `devDependencies`. Both reported an
  empty change list. Edited copies of the 12.9.4 archive confirmed that
  Tools ignored version and development dependency edits, and detected
  a new export and an altered runtime file. The Tools manifest uses an
  executable Boolean and a different JSON shape from the current manifest. Replacing the manifest
  source would change the aggregate input even on the same package.
- Found a release parity gap. Using the pinned npm 11.21.3, packed a
  runtime file in modes `0644`, `0744`, `0755`, `0654` and `0645`.
  The archive preserved these modes. npm normalized a separately
  declared CLI entry to `0755`. The current TestMints manifest preserves
  all three execute bits. Tools 6.2.0 collapses them to a Boolean.
  The published Tools JAR flagged `0755 → 0644` but reported no
  change for `0755 → 0744`. The latter would skip a release under
  `CHANGES` even though the executable permissions shipped to consumers
  changed. Request a Tools comparison policy that preserves the entire
  executable mask, or record maintainer approval for Boolean semantics.
- Exercised the published Tools JAR against a loopback registry fixture
  with the approved 12.9.4 tarball. A local writer accepted the bytes
  and threw before acknowledging. Recovery checked the exact 12.9.4
  even with latest at 12.9.5, reported acceptance and left the
  submission count at one. Conflicting integrity and a missing release
  with no clearance both stopped before writing. No public upload or
  registry mutation was performed. Tools confirms exact integrity
  after submission with one read. An unconfirmed read requires
  recovery after propagation.
- Prototyped fresh delivery via Tools `CHANGES` and recovery via
  `recoverApprovedNpmPackages`. The recovery API supports a set of exact
  cleared targets, while the single-package Gradle task exposes only
  `VERIFY`, `CHANGES` and `FIRST`. The prototype keeps the immutable
  GitHub release, tag ancestry, tested checkout and asset approval
  checks in TestMints. Removing the superseded `release:publish`
  package script changes packed `package.json` and would count as a
  content change on rollout, even with the aggregate manifest format
  preserved.
- The prototype configured and compiled. Versioned `:javascript:verifyRelease`
  at 12.9.4 passed for core, Vitest and Playwright. The parallel Gradle
  `:javascript:check` reached Playwright installation and was cancelled
  to free the shared checkout. A standalone `npm run check` raced an
  npm install and saw missing Playwright CLI files, so it does not
  provide a suite result. Parked the prototype pending the executable
  mode decision and restored the current release behavior.

- Resumed with the published [Tools 6.2.1](https://github.com/robertfmurdock/ze-great-tools/releases/tag/6.2.1)
  fix for [#440](https://github.com/robertfmurdock/ze-great-tools/issues/440).
  Compared npm-packed archives with the Maven Central JAR. Changing a
  runtime file from 0755 to 0744, 0644, 0645 or 0654 changed the manifest.
  The published 12.9.4 tarball matched npm 12.9.1. Version and dev dependency
  edits still matched, and export and runtime edits differed.
- Exercised the single-package delivery operations against a loopback
  registry. CHANGES returned retained 12.9.1 for the real 12.9.4 candidate.
  For an edited runtime, the writer accepted the candidate then threw.
  VERIFY and a cleared CHANGES retry both recognized exact 12.9.4 after
  latest moved to 12.9.5. Conflicting integrity and missing evidence in
  VERIFY stopped delivery. The writer saw one submission across the run.

- Replaced the JavaScript tar reader, registry client and publisher with
  Tools 6.2.1. Kept the GitHub trust check and isolated consumers here.
  A separate local Tools comparison feeds Fingerprint without requiring
  GitHub or npm. Comparing this checkout at 12.9.4 with the saved npm
  baseline showed only package.json changed because we removed obsolete
  release commands. Expect a new aggregate fingerprint and a changed npm
  package on rollout.
- Tested Gradle recovery with saved GitHub assets, stubbed Git and GitHub
  commands and read-only public npm. It verified 12.9.1 and stopped at
  absent 12.9.4 without rebuilding. Checked five status scenarios and six
  workflow routes locally with stand-ins for external writes. Handoff
  review removed the npm install from verification-only recovery and
  clarified clearance after an interruption before submission.
- Two independent reviews scored readability 9 and teaching 8. The
  contributor separated draft and immutable inputs, checked ancestry,
  prereleases and stale local bytes, and cleared previous receipts before
  verification. A 9/9 reader found gaps around binary input and stale
  FETCH_HEAD. The contributor made the fixture depend on fetching the
  tag and used non-UTF-8 bytes. Removing the fetch or decoding as text
  failed the positive example. Final independent review scored 9/9.
  The weakest example was fresh approval with recovery inputs present.
  Separately ran fresh approval without RELEASE_SHA on the five-asset
  12.9.1 metadata and checked the approved tarball byte for byte.
- Pinned npm run check and JDK 21 :javascript:check each passed 203
  tests. :javascript:verifyRelease at 12.9.4 installed and exercised the
  local candidate with core, Vitest and Playwright. Repeated
  :javascript:generateFingerprint and :javascript:compareLocalNpmPackages
  without build cache against the saved 12.9.1 baseline. Only package.json
  differed. Checked the fresh release task graph without executing it.

- The first isolated root check failed when the nested plugin fixture
  could not write the Kotlin/Native lock. Staged it with a writable
  KONAN_DATA_DIR, then ran JDK 21 check --no-daemon --no-build-cache
  --max-workers=4 with the normal environment and local Playwright
  browsers. It passed with 256 tasks executed and 1209 up to date,
  including fresh JavaScript tests, plugin metadata, selection and
  consumer checks. No incoming card links needed updating.

## Outcome

Tools 6.2.1 handles packed-file comparison, selective delivery and exact
target verification. The executable-bit blocker is resolved. Recovery
uses the published tarball and defaults to verification. Only a new
dispatch with the exact cleared target can retry an uncertain submission
after investigation. See the [recovery guide](../../javascript/docs/publishing.md#retry-npm-delivery).

The next authorized changed-package release must confirm GitHub Actions
trusted publishing, public access and provenance on npm. No release or
registry write was performed here.
