# MINT-8 — Deliver Action Mint processor updates independently of its libraries

## Goal

Each Action module may have its own version. A Kotlin Multiplatform
consumer can update the Action Mint plugin by ID
and receive a new processor while keeping the same three library versions.
Publication tools can discover those versions from the plugin marker
without executing the plugin. See [issue #706](https://github.com/robertfmurdock/testmints/issues/706).

## Flow

1. Stage a baseline in a local Maven repository. Stage an update that changes
   only `action-processor` among the four Action modules. Keep `action`,
   `action-async` and `action-annotation` at their baseline versions.
2. Starting at the new plugin marker, discover the four versions through
   published metadata.
3. In a separate build, update only the plugin version. Apply it directly
   and also try declaring it with `apply false` at the root and applying
   it in a child. Neither consumer supplies a BOM or Action module versions.
4. Compare resolved dependencies with the discovered versions and run JVM KSP.

## Constraints and acceptance evidence

Include two independently failing checks in normal build verification.

- **Published metadata.** Follow dependencies, platform imports and
  constraints in published POMs and Gradle Module Metadata. Only assertions
  know the expected modules and versions. Discovery must work without plugin
  source, execution or a TestMints-specific route. Demonstrate that removing
  a required metadata link fails this check even if the plugin still works.
- **Consumer behavior.** Resolve the staged publications without composite
  substitution. In both application modes check all three libraries on JVM
  and JS and the processor on JVM KSP. Verify that KSP generates usable code
  and that the processor stays off the JVM application runtime classpath
  when nothing else requests it. A correct metadata graph alone cannot
  establish which modules the plugin requests.

Also verify compatibility with the existing [TestMints BOM](../../libraries/testmints-bom/build.gradle.kts).
Keep the current release policy. Selective uploads and Mint Logs changes
are outside this card.

## Plan

1. Trace the [plugin requests](../../plugins/action-mint-plugin/src/main/kotlin/com/zegreatrob/testmints/action-mint.gradle.kts)
   and [generated version](../../convention-plugins/src/main/kotlin/com/zegreatrob/testmints/plugins/published-gradle-plugin.gradle.kts).
   Show where the staged update fails with today's metadata and consumer.
2. Evaluate an Action Mint BOM shared by the published plugin dependency
   and generated template. Ensure common code and KSP each receive the
   constraints they need. Keep module selection in the plugin. Choose the
   simplest design that satisfies both checks.
3. Exercise both checks against the staged update and verify the existing
   BOM case separately. Follow the [verification guide](../context/GRADLE.md#verification).

## Execution log

- Reviewed #706, the plugin, version generation and BOM. The existing
  [consumer build](../../plugins-test/settings.gradle.kts) includes local
  builds, so it cannot by itself prove what a published marker exposes.
  The trial reported in #706 has not been reproduced here.

- The template supplies one root version to all four requests. The plugin
  publication has no corresponding dependencies or constraints. Stage real
  publications from isolated copies so verification cannot overwrite the
  current build outputs or resolve via composite substitution.
- Staged 1.0 and processor/plugin 1.1 locally. The metadata walk found
  no action version. With plugin 1.1, verifyAction failed to resolve all
  three libraries at 1.1. Use runtime constraints on the plugin instead of
  another platform publication. A single actionLibraryVersion build input
  retains the three libraries together and defaults to the release version.
- The first fixture called wrap from common code. JVM KSP generated it in
  JVM sources, so the example now compiles the call in jvmMain. Baseline
  verifyAction passed. JVM and JS compilation classpaths are resolved separately.
- Ran ./gradlew checkActionMetadata checkActionConsumer --continue -q.
  Both passed for 1.0 and 1.1, including root apply false with child use
  and a separate 1.1 run with testmints-bom 1.0. Removed the processor
  constraint only from the staged 1.1 .module. The metadata walk failed
  with an empty processor version set while clean verifyAction still ran
  JVM KSP and compiled successfully. Restored the file.
- JDK 21 ./gradlew check -q --console=plain passed after restricting
  plugin resolution to the staged repository for TestMints. The dashboard
  reported 970 passed, 0 failed and 0 skipped, including reused results.
  Both direct and child builds produced AddWrapper.class. No incoming
  references found by findWorkCardReferences or filename search.

- Reopened after clarification. The processor-only update in the flow
  hid the need for distinct versions of the three retained libraries.
  Exercise two plugin releases with four distinct module versions each,
  including a processor version different from the plugin version.

- With distinct versions, both checks failed against the grouped design.
  The 1.4 marker led to action 1.4 and the JVM consumer requested all
  libraries at 1.4. Replaced actionLibraryVersion with one property per
  module. The generated requests and publication constraints use the same
  coordinates. Existing release and library publication settings remain intact.
- JDK 21 ./gradlew checkActionMetadata checkActionConsumer --continue -q
  passed for plugin 1.4 and 1.6 using processors 1.3 and 1.5 respectively.
  Both retained action 1.0, action-async 1.1 and action-annotation 1.2.
  Verified the 1.6 consumer separately with testmints-bom 1.3. Removing
  just the action constraint from a copy of the 1.6 module metadata failed
  discovery. A constrained library's transitive dependencies cannot supply
  a missing constraint.
- JDK 21 ./gradlew check -q --console=plain passed after the revision.
  The reference report and filename search found no incoming links.

- Reopened to remove the four production version properties. Use Gradle
  dependency constraints for version selection. The local fixture stages
  distinct project versions and changes the declared constraints to match.
  Keep assertions independent of that setup.

- With only the fixture changed, checkActionMetadata passed and
  checkActionConsumer failed. The plugin still requested three missing
  1.4 libraries despite the correct published constraints. Generating
  requests from the constraint objects fixed the mismatch. The fixture
  first checks the default release version on each constraint.
- JDK 21 ./gradlew checkActionMetadata checkActionConsumer --continue -q
  passed with no module version properties. The two staging invocations
  now publish plugin 1.4 with processor 1.3 and plugin 1.6 with processor
  1.5. Both use libraries 1.0, 1.1 and 1.2. The separate BOM case uses
  the baseline testmints-bom 1.4.
- JDK 21 ./gradlew check -q --console=plain passed. The reference report
  and filename search found no incoming links.

## Outcome

Action Mint publishes Gradle dependency constraints and generates its
requests from the same constraints. Production keeps the release version
for each module. Only the local publication fixture selects distinct
versions. There are no new production version properties. Consumers change
only the plugin version. Verification uses unsigned local publications,
Bash and Python 3. Release and upload policy remain unchanged.
