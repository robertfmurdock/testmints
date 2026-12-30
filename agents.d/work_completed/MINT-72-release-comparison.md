# MINT-72 — Compare release fingerprints and save diagnostic reports

## Goal

Let CI explain changes by project and publication, forcing a snapshot only on an explicit match.

## Flow

Compare against the previous release, calculate the candidate, then attach its aggregate pair and both TSVs alongside existing assets.

## Constraints and acceptance evidence

Use a published compatible 5.x plugin. Preserve the ordinary publication policy and npm delivery. Check match, difference, missing evidence and candidate assets locally without writes to hosted services.

## Plan

Check available versions and the task contract, integrate the comparison, verify release evidence.

## Execution log

- 2026-12-30 — Started from MINT-70.
- Portal metadata ended at 5.11.1 and Central at 5.11.0. The 5.29.0 marker
  and implementation POM requests returned 404. The existing 5.11.1 build
  failed `:help --task compareRelease` with a missing task.
- RoB chose the [5.29.0 release archive](https://github.com/robertfmurdock/ze-great-tools/releases/tag/5.29.0)
  temporarily for CI. Verified central.zip against the GitHub SHA-256, then
  extracted just the plugin and its marker. Changing one digest digit stopped
  the workflow command before extraction. Use an exclusive repository for the
  two coordinates in comparison and release only. Leave local pins unchanged.
- Rehearsed on JDK 21 in a disposable checkout, using a local gh substitute
  for previous release reads. With production-only aggregation, equality
  exported true and a different or missing digest left false. A difference
  printed “Publication comparison unavailable” even with both TSVs present.
  Fingerprint 5.29.0 reads the current inventory through the aggregate input.
- RoB chose to include Maven files in the digest now. Connected the inventory
  to the aggregate in the disposable checkout. Ran
  `:preparePublicationAudit` and dry-run `:libraries:publish :plugins:publish`
  with `-I build/publication-audit.gradle -PfingerprintRepository=sonatype`
  at 12.9.0. Verified 107 publications and 474 files. Removing the temporary
  repository stopped plugin resolution at 5.29.0.
- `:compareRelease --github --reports=all --export-match` at 12.9.0 exported
  true on replay. Changing only the BOM's Mint Logs plugin constraint to 12.8.0
  left false, reported the changed BOM POM and module, and left the project
  TSV byte-identical. Missing release files reported unavailable and left false.
- Restored the constraint. At 12.9.1 `:validateGithubReleaseAssets` validated
  the aggregate pair, both TSVs and the npm tarball. Both TSV headers carried
  12.9.1. No hosted tag, upload or registry writes.

- Ran the exact workflow preparation step and actionlint 1.7.12 across the
  workflows. In a fresh export including MINT-71, compared with the published
  12.9.0 GitHub release. Its old digest differed, neither TSV was available
  and no match was exported. Validated local candidate 12.9.1 including the
  npm consumer checks. Saved its four fingerprint files outside build outputs
  and replayed at 12.9.1. The match exported true. The JDK 21 root check
  passed. No incoming links. Hosted Linux execution remains unverified.

## Outcome

CI now compares production and Maven inputs together. Only an explicit match
can force a snapshot. Release attaches candidate evidence even when the previous
release lacks reports. Once the Plugin Portal supplies the plugin, move report
wiring to the build scripts, update all three catalogs and retire the temporary
repository and init script. Recheck coverage and baseline on the v6 upgrade.
