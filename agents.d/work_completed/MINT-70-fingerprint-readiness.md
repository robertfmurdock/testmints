# MINT-70 — Assess Fingerprint v6 readiness

## Goal

Decide what TestMints needs before a release owner can trust a v6 fingerprint
match and whether the same upgrade enables selective delivery.

## Flow

Compare at the previous version, calculate a candidate, then build and save
evidence at the candidate version. Check what a BOM-only change does.

## Constraints and acceptance evidence

Use a disposable export and local Tools artifact. Compare generated Maven
files with the dry-run publish graph. This cannot prove hosted delivery or
the behavior of a future release. Leave CI and publication policy alone.

## Plan

Inspect both builds, preview the defaults, replay unchanged and edit one
constraint. Separate ordinary release preparation from selective delivery.

## Execution log

- 2026-12-30 — Reviewed TestMints 74b1f4bb and ze-great-tools 61721a09,
  including docs/drafts/upgrading-to-v6.md and TOOL-328. The composite selects
  libraries, plugins and JavaScript. JavaScript fingerprints package contents.
  Libraries omit the BOM from production. Main KLIBs already use relative paths.
- Used a disposable git archive and the sibling build's fingerprint-plugin.jar.
  Direct plugin lookup failed with a buildscript classpath, so used a temporary
  local plugin marker for all four builds. Set publicationProjects to an empty
  set in libraries and connected the root aggregate to the generated Maven
  manifest. Used 12.9.0 from previousVersion and default targets.
- With Gradle 9.9.4 on Corretto 22, offline and without configuration cache,
  ran :aggregateFingerprints :preparePublicationAudit. Saved the aggregate
  pair and both TSVs. Ran :libraries:publish :plugins:publish --dry-run
  -I build/publication-audit.gradle -PfingerprintRepository=sonatype.
  Verified 107 publications and 474 files, including both markers, both
  implementations and the BOM. JavaScript contributed build/contents.json
  to the project report.
- :compareRelease --directory=<saved> --reports=all matched unchanged.
  Changed only the BOM's Mint Logs plugin constraint to 12.8.0. The project
  report stayed identical. Only the BOM POM and module rows changed, and the
  digest differed. Both comparisons exited successfully. Restored the export.
- Rechecked the restored export on Corretto 21 with configuration caching.
  The sandboxed daemon could not lock the Kotlin/Native distribution.
  A fresh process with cache access and --no-daemon matched the saved digest.
  No incoming card references found.

## Outcome

Recommend the v6 aggregate defaults for ordinary releases. Upgrade the root,
libraries and plugins catalogs together (JavaScript shares root). Repeat
the audit and replay on Linux with the released plugin. Keep snapshot forcing
off for the first trusted stable baseline. Attach project-fingerprints.tsv and
publication-fingerprints.tsv alongside the existing aggregate pair for full
diagnostics. If adopting compareRelease --github --reports=all --export-match,
initialize FINGERPRINT_MATCHES_PREVIOUS=false and use only its exported match.

Treat selective delivery as a separate decision. Action Mint already derives
requests from published constraints (MINT-8). Mint Logs still embeds the release
version. Both plugin constraints in the umbrella BOM use the root version.
Exercise mixed versions, verified retained artifacts and recovery locally
before considering a change to bulk publication. A GitHub asset alone cannot
prove delivery during the Central pause. No release or upload was attempted.
