# MINT-80 — Skip stable releases when only Fingerprint’s version changes

## Goal

A compatible Fingerprint upgrade alone should select a snapshot. A real
change should reach Tagger. An inconclusive comparison must stop version
selection and explain what failed.

## Flow

Replay the [12.9.4 comparison](https://github.com/robertfmurdock/testmints/actions/runs/53213410319)
against 12.9.3 with the original targets. Only the automatic producer
versions changed. Then change a packed JavaScript file and compare again.

## Constraints and acceptance evidence

- Demonstrate `unchanged` for the compatible transition and `changed` for
  a JS-only change. Verify a Maven output change also reaches Tagger.
  Use matching Linux evidence for hosted comparisons. A macOS aggregate
  can differ for reasons unrelated to the upgrade.
- A failed command, corrupt evidence, unsupported transition or missing,
  duplicate or invalid decision must stop before version calculation.
  Accept Gradle’s additional `build-scan-url` output. Never reuse an old result.
- Keep manual recovery independent of push comparison. Use saved evidence
  or read-only registry access. No release is needed for the rehearsal.

## Plan

1. Follow the [6.2 release gate](https://github.com/robertfmurdock/ze-great-tools/blob/6.2.0/tools/fingerprint-plugin/README.md#gate-a-release-in-github-actions).
   Align Fingerprint across the root, libraries and plugins catalogs.
   JavaScript shares the root catalog. Check the explicit `pluginVersion`
   in [the root build](../../build.gradle.kts) before enabling replay.
   Verify the automatic label resolves to the actual plugin version
   instead of `development`. Preserve the meaning of historical labels.
2. In [Build](../../.github/workflows/main.yml), replace `continue-on-error`
   and the match flag with `-PfingerprintReleaseDecision=true`, a fresh
   output file and exactly one decision after success. Keep snapshot
   selection separate from approval to publish.
3. Exercise the workflow cases above, run the root check and update the
   [comparison instructions](../context/GRADLE.md#publication).
   Record the first ordinary push result when available.

## Execution log

- [Tools #437](https://github.com/robertfmurdock/ze-great-tools/issues/437)
  shipped in 6.2.0. The current workflow treats a failed comparison like
  a mismatch. The root overrides the label that enables automatic replay.

## Outcome

Pending.
