# MINT-73 — Reproduce CI release comparisons locally

## Goal

A maintainer can explain why a push would cut a release or force a snapshot
using the same published Fingerprint 6 plugin locally and on Linux CI.

## Flow

Run `./gradlew :compareRelease --github --reports=all --export-match` with
`-Pversion` set to the previous stable version. Inspect the project and
publication differences. Only an explicit trusted match can force a snapshot.
Build and attach the candidate's evidence at the candidate version.

## Constraints and acceptance evidence

- Audit the Maven inventory against the publish graph, including the BOM,
  plugin markers and implementations. Check JavaScript package contents too.
- Replay saved evidence at the same version. Expect a match unchanged.
  Change just a BOM constraint, then separately a packaged JS file. Each
  must break the match. The BOM edit must leave the project report unchanged.
- Missing evidence must leave snapshot forcing off. Validate the aggregate
  pair, both TSVs and npm tarball before upload. Local replay cannot prove
  what a clean Linux runner downloads.

## Plan

1. Align the root, libraries and plugins catalogs on released Fingerprint 6.
   Reuse any landed upgrade. Keep production selection, use the Maven defaults
   and wire reports in Gradle. Remove the CI archive download and init script.
2. Run the audit and replay on JDK 21. Preserve existing delivery behavior.
3. Keep snapshot forcing off while establishing the first trusted stable
   baseline. Check the hosted assets and replay on Linux before enabling
   match-based suppression. Record the release and run used.

## Execution log

- 2027-01-01 — [MINT-72](../work_completed/MINT-72-release-comparison.md)
  wired 5.29.0 in CI while local catalogs selected 5.11.1. The Portal now
  serves the 6.0.0 marker and implementation. Release 12.9.1 has both
  aggregate files and both TSVs. Its compatibility with 6 remains unverified.

## Outcome

Pending.
