# MINT-8 — Deliver Action Mint processor updates independently of its libraries

## Goal

A Kotlin Multiplatform consumer can update the Action Mint plugin by ID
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

## Outcome

Open. Next, stage the baseline and capture the current failure.
