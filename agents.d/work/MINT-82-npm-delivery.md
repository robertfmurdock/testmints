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

## Outcome

Blocked on [Tools #440](https://github.com/robertfmurdock/ze-great-tools/issues/440). The current npm delivery path remains in use.
