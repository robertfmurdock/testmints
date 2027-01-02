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

## Outcome

Pending.
