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
   Verify the hosted delivery API before wiring the stable workflow.
   Fingerprint 6.0.0's [Portal recovery client](https://github.com/robertfmurdock/ze-great-tools/blob/6.0.0/tools/fingerprint-plugin/src/main/kotlin/com/zegreatrob/tools/PortalDelivery.kt)
   requires a test port on loopback. Resolve this gap without discarding marker coverage
   or substituting Central files for Portal evidence.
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

## Outcome

Open. The existing stable workflow still publishes in bulk. The next
release needs a verified shared plan and hosted delivery recovery.
