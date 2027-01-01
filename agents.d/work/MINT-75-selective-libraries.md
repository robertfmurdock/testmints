# MINT-75 — Release libraries and Gradle plugins from one plan

## Goal

The normal stable release can ship a library, a Gradle plugin, or both.
Consumers using the BOM or a plugin ID get compatible versions. Unrelated
publications keep their last verified versions.

## Flow

Compare the checkout with the last delivered inventory. Review one plan
showing each assignment, why it changed and where it must be delivered.
Stage and verify the selected signed files. After approval, deliver them
to Central and the Plugin Portal as applicable. If delivery stops, resume
the outstanding work from the approved record. A clean checkout can
make the next comparison without repeating an accepted upload.

## Constraints and acceptance evidence

- Exercise the same selection and version wiring in normal checks and
  stable releases. Use local repositories in checks. Keep approval for
  external writes. Remove temporary switches and duplicate publishing paths.
- Change Minspy alone. Inspect its POM, module metadata, target links and
  BOM. Resolve it with a retained library. Expect no Portal submission.
- Change Action Mint and Mint Logs separately. Check implementation,
  marker and BOM versions. Apply each plugin by ID, run Action Mint
  processing and exercise Mint Logs JS hooks against retained libraries.
  No unrelated library upload or request for a missing candidate runtime.
- Change the processor and follow its published references through the
  plugin, marker and BOM. Exercise a combined change and verify that
  the selected files at each destination match the same assignments.
- Reject missing, altered or unverified retained files before upload.
  Interrupt Central, then separately fail the Portal after Central accepts
  files. Reconcile ambiguous responses and resume only outstanding writes.
- Preserve npm delivery and recovery, snapshot suppression and uniform
  comparison evidence. Keep signed delivery proof separate. Replay a
  second change and an unchanged checkout using the mixed record.
  Verify actual Central availability and Portal marker resolution on the
  next authorized release independently of GitHub assets.

## Plan

1. Reuse the full Fingerprint preview and feed assigned coordinates into
   the umbrella BOM, plugin metadata and generated requests. Exercise
   those decisions through the existing publication consumers in root check.
2. Establish a verified starting inventory across both registries.
   Evaluate Fingerprint 6.0.0's [PublishedDelivery](https://github.com/robertfmurdock/ze-great-tools/blob/6.0.0/tools/fingerprint-plugin/src/main/kotlin/com/zegreatrob/tools/PublishedDelivery.kt)
   with one approved inventory spanning both Maven builds. Supply the
   registry writers and durable delivery history. Verify Portal markers
   independently against the signed Central coordinates.
3. Replace bulk stable publication with the shared plan. Preserve the
   verified candidate assets, signing, approval, persistent attempt state
   and npm delivery. Exercise the full matrix above and document bootstrap,
   interruption, recovery and the next comparison before closing.

## Execution log

- 2027-01-01 — [MINT-70](../work_completed/MINT-70-fingerprint-readiness.md)
  identified the gap between release assets and registry delivery.
  The [umbrella BOM](../../libraries/testmints-bom/build.gradle.kts) currently
  assigns both plugin constraints the root version.

- 2027-01-01 — Fingerprint 6 rejects plugin markers on its Maven-only
  transport. Kept the complete preview as a compatibility check and used
  a signed libraries-only record for Central. Both plans must agree on
  every library. Retained plugin constraints use the uniform comparison
  version. Plugin advances stop before staging and remain MINT-76 work.
- In a disposable export on JDK 21, signed a 12.9.1 fixture with a
  temporary key. Captured the preview and verified library inventory
  against separate local copies. Added a constant in Minspy commonMain.
  Both plans advanced Minspy, its target publications and the BOM to
  12.9.2. Compared the POM and module constraints and followed every
  available-at link. A fresh Java consumer using only the fixture for
  TestMints resolved Minspy JVM 12.9.2, Standard and Report JVM 12.9.1.
- Simulated tag and release with a loopback Central service. The first
  export lacked Tagger's Git directory. After supplying it, the simulator
  lost the start response and the separate contribution task lacked a
  real Git HEAD. Corrected the HTTP fixture and used the saved journal
  with resumeSelectiveCentral. It discovered the open repository. After
  accepting a signature the service returned 503. The next resume read
  back the attempted paths, completed 188 distinct PUTs with no repeats
  or retained versions, and verified public payloads and signatures.
- Changing the retained Action JAR in the Central copy stopped planning
  with a delivery mismatch. Restored it. A clean export using the mixed
  record and proof retained all assignments for 12.9.3. Prepared another
  Minspy edit at 12.9.6 using the same 12.9.1 comparison. A fresh Gradle
  process with Kotlin and npm cache access resolved sandbox lock failures.
  Verified all three npm consumers, the uniform aggregate and both TSVs,
  matching plans and signed stage. Restored the attempt in a clean export.
  Approved release --dry-run selected only the expected library uploads
  and gated GitHub tasks on Central. No bulk Sonatype or Portal writer.
- Checked Bash syntax and parsed the workflow YAML. Exercised the shell
  handoff and plugin refusal with stub commands and captured plans.
  Root `./gradlew check -q --console=plain` passed on JDK 21, including
  cached results. No incoming card references or filename links found.

- 2027-01-01 — Reopened after review. The opt-in rehearsal passed while
  the default workflow still bypassed it and a plugin change blocked
  delivery. Removed the library-only workflow, script and rollout guide.
  Folded [MINT-76](../work_completed/MINT-76-selective-plugins.md) into this
  card. The earlier rehearsal remains evidence for Central alone.
  See the [card splitting guidance](../context/WORK_CHECKLIST.md#start).

- The [publication fixture](../../plugins-test/publication/local.gradle)
  used to replace runtime constraints after the plugins declared them.
  Supplying Fingerprint assignments instead exposed Mint Logs 1.4 asking
  for runtime 1.4 when the fixture supplied 1.3. Both plugin builds and
  the BOM now use publicationDependency for cross-build constraints.
  Generated plugin requests still follow their published constraints.
- Ran `:checkPluginMetadata :checkPluginConsumer` on JDK 21. Both passed.
  The BOM 1.7 example retains Action Mint 1.6 and Mint Logs 1.4. Removing
  just the Action Mint API constraint in a disposable module passed the
  original runtime-only assertion. The revised check caught the loss in
  apiElements and also checks runtimeElements and Maven dependency management.
  The fixture supplies assignments directly. It does not exercise selection
  or registry writes.

- Root `./gradlew check -q --console=plain` passed on JDK 21 including
  the Mint Logs functional suite. Checked both card lists, the merged
  outcome and relative links. Next, establish how to reconcile real
  Portal delivery with Central and verify the prior delivered inventory.

- 2027-01-01 — [CI for 4797d722](https://github.com/robertfmurdock/testmints/actions/runs/53160829916)
  passed. It selected 12.9.3-SNAPSHOT and ran 107 Sonatype publication
  tasks. The stable release task was skipped.

- Reconstructed the [12.9.2](https://github.com/robertfmurdock/testmints/releases/tag/12.9.2)
  uniform record (SHA-256
  `607a6acf66208e9b83a348b7603d99aa6e94fca2625d112a11ea266426e4fa8b`).
  All rows matched publication-fingerprints.tsv (SHA-256
  `5dae060cc07caedcd5f80d7af81a1651005c53e9028b9316d956b6cf4e99e622`).
  The publication and project reports reproduced locally. The aggregate
  differed in the main classpath directory size on macOS versus Linux.
  Kept the original evidence intact.

- Added [local fetch, verification and staging](../context/GRADLE.md#verify-and-stage-a-mixed-release-locally).
  Verified 474 Central payloads across 107 coordinates against the record
  and public key `7DABA074279AF589474022C770AE01B343287D2F`.
  Both plugins' ten Portal implementation files matched and verified.
  The Portal returns rewritten marker POMs and HTTP 404 for their signatures.
  Matched the two markers and their implementation dependencies to signed
  Central markers. Rejected an altered JAR and a changed Portal marker in
  separate local checks. Reverified the untouched snapshot.

- A staged consumer exposed PluginVersions.bomVersion stuck at 12.9.2
  when the plugin advanced to 12.9.3. Generate it from the assigned plugin
  version. Both plugins force the BOM forward through its constraints.
  Exercise the different comparison and assigned versions in root check
  and reject a valid marker pointing at an older implementation.

- Rehearsed signed staging in an isolated checkout with disposable keys.
  Each plugin change advanced only its implementation, marker and BOM.
  A processor edit also advanced the processor and its JVM publication
  with Action Mint. The combined processor, Minspy and Mint Logs change
  advanced 17 coordinates. Ran the Action Mint classpath and processing
  checks and Mint Logs JS dependency checks against the staged versions.

- Simulated Central acceptance and an incomplete Portal snapshot. Verification
  failed until the missing Mint Logs group was supplied. On the resulting
  mixed record an unchanged checkout retained all 107 coordinates. Changing
  only Minspy advanced its publications and the BOM while both plugins
  stayed at 12.9.7. The local hash inventory binds staged bytes to the
  record. It proves neither upload nor automated retry.

- Final JDK 21 `./gradlew check -q --console=plain` passed, including
  the publication metadata and consumer checks. Reverified the mixed
  snapshot and rejected a hash inventory paired with the wrong record.
  `./gradlew listWorkCards -q` lists MINT-75 as active.

- 2027-01-01 — Corrected the scope of the loopback limitation. It applies
  to the [selectivePublication Portal recovery client](https://github.com/robertfmurdock/ze-great-tools/blob/6.0.0/tools/fingerprint-plugin/src/main/kotlin/com/zegreatrob/tools/PortalDelivery.kt).
  Ze Great Tools uses PublishedDelivery in the same 6.0.0 tag to plan
  [Central recovery](https://github.com/robertfmurdock/ze-great-tools/blob/6.0.0/tools-plugins/src/main/kotlin/com/zegreatrob/tools/plugins/RecoverMaven.kt)
  and select [Portal submissions](https://github.com/robertfmurdock/ze-great-tools/blob/6.0.0/tools-plugins/src/main/kotlin/com/zegreatrob/tools/plugins/Distribution.kt).
  The caller performs uploads and records results.

## Outcome

Open. The stable workflow still publishes in bulk. Next, connect the staged
files from both builds to PublishedDelivery and exercise recovery in normal
checks. After Central succeeds and one Portal submission fails, a clean
checkout must reconcile uncertain responses and retry only outstanding
work. Verify both registries on an authorized release.
