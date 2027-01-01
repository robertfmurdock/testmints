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
- 2027-01-01 — Resolved 6.0.0 from the Portal on JDK 21. Removed the
  archive download and init script. Kept the production selection and used
  the plugin's default Maven coverage. Tagger now takes all four evidence
  files from their task providers. CI compares for diagnostics and passes
  `-PtaggerForceSnapshot=false` during the transition.
- In a disposable checkout, ran `:preparePublicationAudit :aggregateFingerprints`
  at 12.9.1, then `:libraries:publish :plugins:publish --dry-run
  --no-configuration-cache -I build/publication-audit.gradle
  -PfingerprintRepository=sonatype` at the same version. Verified 107
  publications and 474 files, including the BOM, both plugin markers and
  both implementations. Saved the aggregate pair and reports outside the
  checkout. Unchanged replay with `:compareRelease --directory` and
  `--reports=all --export-match` appended a true match to a temporary
  `GITHUB_ENV`. See the [local commands](../context/GRADLE.md#publication).
- The first run labeled the root plugin `development`. Read the version
  from the root catalog on `generateFingerprint` and repeated the audit,
  replays and candidate validation. All four manifest entries now say 6.0.0.
- Changing only the BOM's Mint Logs plugin constraint to 12.8.0 changed
  just the BOM module and POM. The project TSV stayed byte-identical.
  Restoring the BOM and editing the packaged JavaScript README changed only
  the project row for `build/contents.json`. The Maven TSV stayed identical.
  Both differences and a missing baseline left the match flag false.
- `:validateGithubReleaseAssets -Pversion=12.9.2 --no-configuration-cache`
  validated the aggregate pair, both TSVs with candidate headers and the
  npm tarball. Core, Vitest and Playwright consumer checks passed.
- On macOS, `:compareRelease --github --reports=all --export-match`
  at 12.9.1 read the hosted 5.29.0 evidence. It reported a difference
  and exported no match. The log showed version and classpath size changes.
  The publication report flagged Mint Logs sources JARs and module metadata.
  This cross-platform comparison cannot establish a Linux baseline.
- JDK 21 `./gradlew check -q --console=plain`, JavaScript `npm run check`,
  actionlint 1.7.12 and `git diff --check` passed. No publication or upload.
- 2027-01-01 — After RoB pushed `601a12ca`, the release step in
  [Linux run 53153104850](https://github.com/robertfmurdock/testmints/actions/runs/53153104850)
  published [12.9.2](https://github.com/robertfmurdock/testmints/releases/tag/12.9.2).
  Verified the annotated tag points to the pushed commit. Downloaded all
  five assets and checked their sizes and SHA-256 digests against GitHub.
  Both TSV headers and the packaged npm manifest identify 12.9.2. The
  aggregate log identifies Fingerprint 6.0.0 for all four builds.
- Replayed a fresh archive of that commit in an isolated Linux x86-64
  container with Temurin 21. Docker killed the first Gradle daemon under
  memory pressure. Retried in the same container with one worker, a 2350m
  heap and in-process Kotlin compilation. At `-Pversion=12.9.2`,
  `:compareRelease --directory=/baseline --reports=all --export-match`
  reported a match and exported true. All four regenerated fingerprint
  files were byte-identical to the hosted copies.
- Enabled match-based suppression after replay. Check the comparison step's
  outcome before using its export because Actions tolerates a failed step.
  The publishing run used the transition setting. The enabled condition
  will first run on a subsequent push.

## Outcome

12.9.2 is the first verified Fingerprint 6 baseline. Local and CI comparisons
use the same published plugin. CI forces a snapshot only when comparison
succeeds and explicitly exports a match. Differences, unavailable evidence
and failed comparisons leave normal version calculation in control.
