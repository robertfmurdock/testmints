# MINT-74 — Preview which publications would change

## Goal

A release owner can review the proposed Maven and Gradle plugin versions
and the reason for each change before deciding whether to publish.

## Flow

From a clean checkout, supply a verified previous release and a candidate
version to the root `planSelectivePublication` task. Read
`build/selective/plan.tsv` for each coordinate, producer, action, version
and reason. Stop before staging or uploading.

## Constraints and acceptance evidence

- Compare plan coverage to the publish graph, including multiplatform
  variants, both plugin markers and the umbrella BOM. Keep npm outside
  the Maven plan.
- Replay unchanged, then change one library. Check an unrelated coordinate
  retains its version and trace each dependent that advances to a published
  dependency or constraint. Verify a BOM-only edit separately.
- Remove a retained artifact from a disposable repository. The preview
  must expose the missing evidence. A plan cannot prove registry delivery.

## Plan

1. Add or reuse Fingerprint 6 planning across the composite. Capture a
   uniform release locally if no selective record exists. Verify retained
   files and account for generated inputs and published constraints.
2. Document and exercise the commands from a fresh checkout without
   publish credentials. Include how to obtain the comparison inputs,
   read the reasons and rerun after correcting missing evidence.
3. Verify the preview leaves release tasks and destinations untouched.

## Execution log

- 2027-01-01 — [MINT-70](../work_completed/MINT-70-fingerprint-readiness.md)
  verified BOM sensitivity. A changed digest alone does not identify which
  versions consumers need. The [Tools 6 guide](https://github.com/robertfmurdock/ze-great-tools/blob/6.0.0/docs/fingerprint-plugin-bom.md)
  describes the planner and a TestMints rehearsal.
- 2027-01-01 — Used Fingerprint 6.0.0's planning-only helper with the
  libraries and plugins inventories. Kept JavaScript in the aggregate.
  Ran the [preview commands](../context/GRADLE.md#preview-maven-and-gradle-plugin-versions)
  on Corretto 21 in a clean export of d6e1843e plus the root wiring.
  Used 12.9.1 as a local fixture version and 12.9.2 as candidate.
- Captured the uniform record and audited the Sonatype dry run. All 107
  coordinates matched the plan, including both markers and the BOM.
  For the baseline only, added a disposable file repository with an init
  script and disabled signing. The root fixture task selector missed the
  included builds, so ran each producer's publishAllPublicationsToFixtureRepository.
  Independently matched all 474 file hashes to the inventory. Unchanged
  replay retained every coordinate.
- Added a constant to ActionMintProcessorProvider. The JVM JAR, sources
  and module changed. Checked the multiplatform available-at link, the
  processor constraints in Action Mint and the BOM, and the marker POM's
  implementation dependency. Exactly those five coordinates advanced.
  Mint Logs stayed at 12.9.1. Separately changing the Mint Logs plugin
  template advanced its implementation, marker and the BOM only.
- Pinning the BOM's Mint Logs plugin to 12.8.0 failed the comparison
  version check. Removing only the minspy constraint instead advanced
  only the BOM (POM and module). With sources restored, withholding the
  standard-jvm JAR failed planning with its path and cleared plan.tsv.
  Restoring it reproduced the unchanged plan byte for byte.
- No signing, staging, publishing or release tasks ran during preview.
  Root `./gradlew check -q --console=plain` passed. The incoming reference
  report and filename search found no links.

## Outcome

Release owners can inspect a local plan before deciding to publish.
The planner checks retained file presence. Verify provenance and hashes
separately. This rehearsal establishes neither hosted availability nor
delivery of mixed versions. Release tasks and destinations are unchanged.
