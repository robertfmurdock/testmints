# MINT-71 — Make the Mint Logs library dependency discoverable

## Goal

Let a release planner discover the library version from published plugin metadata.

## Flow

A consumer applies Mint Logs and gets the library requested by its published constraint, even when plugin and library versions differ.

## Constraints and acceptance evidence

Keep the ordinary release version and consumer API. Verify local publication metadata and consumer resolution with distinct versions. No hosted delivery.

## Plan

Exercise the failure, derive requests from the declared constraint and verify the consumer.

## Execution log

- 2026-12-30 — Started from the MINT-70 assessment and MINT-8 precedent.
- Extended the local publication fixture with plugin 1.4 and library 1.3.
  With the original plugin, checkPluginMetadata found no Mint Logs version
  from the marker POM. Independently, the consumer reported a direct
  request for 1.4 on testRuntimeClasspath where the fixture expected 1.3.
- Added a runtime constraint and generated the library coordinate from it.
  The JVM, multiplatform JVM and JS test dependencies and JS hooks all use
  that coordinate. Kept the public bomVersion property. Only the local
  fixture overrides the constraint after checking its release default.
- Renamed the Action-specific internal staging and check tasks to cover
  both plugins. No other callers were found outside historical cards.
  The fixture keeps the five Action consumer builds. The Mint Logs consumer
  checks both the direct request and selected version on all four paths.
- JDK 21 `./gradlew checkPluginMetadata checkPluginConsumer --continue --console=plain`
  passed. Both checks executed. In a disposable copy, removing either the
  implementation POM or its Gradle module file failed the corresponding
  metadata walk even with the other format intact.
- First independent review scored metadata 8/10 for reading and teaching,
  and the consumer 9/10 for reading and 8/10 for teaching. Renamed the
  verification examples to identify dependency checks. The metadata walk
  distinguishes constraints from dependencies that load the library on
  the plugin classpath. The consumer also checks the library stays off
  standalone JVM and multiplatform JVM and JS application runtimes.
  Repeated both focused checks successfully with the staged archive reused.
- Second review scored metadata 8/10 on both measures and consumer
  readability 9/10 and teaching 8/10. A constraint moved to another
  variant and a fixed 1.3 request could escape. The metadata check now
  reads runtimeElements, reporting declarations rather than a resolved
  plugin classpath. Moving the constraint to apiElements in a disposable
  copy failed the Gradle metadata assertion. The two existing staging
  requests now pair Mint Logs plugin 1.4 with library 1.3 and plugin 1.6
  with 1.3.1. The Action check names its resolved classpaths.
- Reproduced the first review's gaps in disposable copies. A runtime edge
  replacing the constraint and a JVM implementation dependency both passed
  the earlier examples and failed their revised assertions. Forcing library
  1.3 for plugin 1.6 failed the new requested-version assertion.
- The final independent reader rated both suites 9/10 for readability and
  teaching. The metadata walk follows runtime edges. The older Action BOM
  remains a separate resolved-classpath case. Hook extraction belongs to
  the existing JS functional tests, not the dependency version example.
- JDK 21 checkPluginMetadata and checkPluginConsumer both executed and
  passed with both releases. The final root check passed. No incoming links.

## Outcome

The plugin publishes the Mint Logs runtime constraint and uses its coordinate
for each test dependency and JS hooks. A release planner can discover the
library version from either metadata format without applying the plugin.
Consumers keep the same plugin declaration.
