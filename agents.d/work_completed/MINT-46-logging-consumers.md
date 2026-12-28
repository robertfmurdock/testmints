# MINT-46 — What does each logging plugin consumer prove?

## Goal

A maintainer can change logging configuration and get precise failures without paying for redundant TestKit builds.

## Flow

Trace each of the six functional cases from the consumer script to the task and observable log or verdict. Identify which decision, if any, can be exercised directly.

## Constraints and acceptance evidence

Preserve real plugin installation, platform defaults and explicit options, combined targets, fresh console output, failed verdicts and timing inspection. Show a fault the proposed boundary catches. Keep the current builds if moving the check would weaken the example.

## Plan

Review the [fixture](../../plugins/mint-logs-plugin/src/functionalTest/kotlin/com/zegreatrob/testmints/logs/plugin/PluginFunctionalTest.kt) and [compilation trial](MINT-43-fixture-compilation.md). Compare a bounded pilot with the same cache state if warranted. Report back to [MINT-45](MINT-45-linux-verification.md).

## Execution log

- 2026-12-28 — Start with existing XML and the plugin implementation. Coordinate any builds with the timing runs.
- Matched the [plugin branches](../../plugins/mint-logs-plugin/src/main/kotlin/com/zegreatrob/testmints/logs/mint-logs.gradle.kts)
  to the six consumers. The retained local TestKit XML from MINT-43
  reported six passes and no skips. It was restored from cache during the
  last check. Times below come from that earlier execution.

| Consumer | Seconds | What would break |
| --- | ---: | --- |
| Node default | 8.3 | Mocha must load the CommonJS hook with no browser configuration. |
| Node ES2015 | 8.5 | Hardcoding the default suffix loses the module hook. The real commands ran a `.js` and a `.mjs` entry respectively on Node 23.9.0. |
| Browser only | 61.5 | Preparing Karma resources only when Node is configured loses browser phase output. This first build also paid startup costs. |
| Combined | 32.5 | Installing one runner's hook at the expense of another loses one of the three distinct console blocks. |
| Kotlin/JVM | 3.0 | Configuring only `jvmTest` misses Jupiter autodetection on the standalone `test` task. |
| Timing | 20.0 | Recording without opt-in, swallowing either failed task, timing skipped verification or trusting replayed output changes the observed files or verdicts. |

- Five logging examples run one build each. The timing example runs
  four. It checks the default first, enables timing on JVM and Node,
  then invokes inspection and comparison with each target's file.
  Only the first five examples forward build output. The default Node
  build restored both JS test compilation and linking and still ran
  Mocha. The first browser time cannot predict what deleting it saves.
- The weakest name is `willConfigureMultiplatform`. The useful promise
  is that three runners log in one consumer. Keep that interaction in
  a single example. A direct suffix check would miss a hook missing
  from the artifact. The [run tests](../../plugins/mint-logs-plugin/src/test/kotlin/com/zegreatrob/testmints/logs/RunsTest.kt)
  already exercise ranking, bad recordings and exclusions directly.
- In [Linux run 52367567708](https://github.com/robertfmurdock/testmints/actions/runs/52367567708),
  the functional XML in `test-output` gave the browser case 219.5 of
  330.4 seconds. Counting lines starting with `Downloading ` in forwarded
  output gave 364 before the first successful build and 371 overall.
  There were 225 from Maven Central, 143 from the Plugin Portal, two
  Node archives and Yarn. Counts do not establish download duration.
- Replacing the plugins composite with `withPluginClasspath()` would
  change what resolves the plugin. Local plugin-under-test metadata
  includes Kotlin Gradle plugin 2.4.21, while the consumer resolves
  [2.5.0](../../libraries/gradle/libs.versions.toml). The libraries
  composite would still load convention plugins. Keep the real lookup.
- TestKit stores dependencies under the plugin build's temporary
  directory. The [setup-gradle cache](https://github.com/gradle/actions/blob/v4/setup-gradle/action.yml)
  covers the outer Gradle user home. A separate snapshot of its
  [dependency cache](https://docs.gradle.org/current/userguide/dependency_caching.html)
  can supply shared artifacts without sharing writable state, credentials
  or init scripts. The coordinator will assess that option in
  [MINT-48](MINT-48-testkit-dependencies.md).

## Outcome

Keep all six configurations. No runner launch could be replaced with a
direct check while preserving its proof. No new build or fault injection
was needed for this review. Measure first-build dependency preparation
before changing the fixture.
