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

- Aligned all four producers through the three catalogs. The root reproduced
  the `development` label on 6.2.0 when another Tools plugin loaded the
  shared package first. Applying Fingerprint first produced `6.2.0` and
  replay aliases for 6.0.0, 6.1.0 and 6.1.1 in an isolated Gradle invocation.
- The GitHub 12.9.4 comparison log shows four labels changing from 6.0.0 to
  6.1.0. Read-only downloads of the 12.9.3 and 12.9.4 manifests independently
  show those uniform labels. Decision mode rejects `--directory` on its own.
  Replay through the GitHub code path uses saved metadata and digest-checked
  files.
- Ran the workflow step against eight stubbed Gradle outcomes. Version
  selection received the expected flag for both decisions, including an
  extra build scan output for `unchanged`. Command failure after an output,
  duplicate decisions, missing decisions, an unknown decision, malformed
  output and a NUL in the decision each prevented version selection. The
  independent review caught that shell substitution strips NUL bytes.
  The parser now validates the entire decision and its count before
  emitting the snapshot flag.

- Used the real 12.9.3 Linux aggregate log to replay the four frozen
  producers. Matched all source bytes against the recorded hashes and
  reproduced the published aggregate digest exactly before introducing
  the 6.2.0 labels. The published Tools 6.2.0 comparator returned
  `unchanged` with the new labels, `changed` after editing one runtime file
  in the packed JavaScript archive and regenerating its manifest, and
  `changed` after substituting the processor JAR size and digest measured
  in the MINT-81 rehearsal. Tested the published 6.2.0 decision request with a
  read-only snapshot of the GitHub CLI metadata and assets. Removing a
  replay alias or corrupting the project report rejected the comparison
  and left the output file empty. The fixture reuses x64 hosted inputs. The
  ARM Linux build returned `changed` because its native Maven coverage differed.

## Outcome

Push comparison now requires one verified Fingerprint decision before
Tagger calculates a version. A producer version change alone selects a
snapshot. The hosted-input replay covered changed and inconclusive
comparisons locally. The first ordinary authorized push will confirm
the hosted workflow integration.
