# MINT-48 — Reuse dependency downloads in a fresh TestKit home

## Goal

Make the first Linux logging consumer cheaper while preserving independent Gradle resolution and real execution.

## Flow

Run the same browser example with an empty TestKit home and with a private dependency snapshot. Count transfers and check the browser output.

## Constraints and acceptance evidence

Keep credentials, init scripts and mutable caches separate. Include preparation cost and missing dependency fallback. Avoid adding cost to every CI hit without convincing evidence.

## Plan

Compare [Gradle’s read-only cache](https://docs.gradle.org/current/userguide/dependency_caching.html) with default behavior. Report the decision to [MINT-45](MINT-45-linux-verification.md).

## Execution log

- [MINT-46](MINT-46-logging-consumers.md) found 371 downloads during one prior Linux suite.
- On macOS arm64 with JDK 21, used a temporary init script to set a
  unique [TestKit directory](https://docs.gradle.org/current/userguide/test_kit.html)
  per invocation. Ran `./gradlew :plugins:mint-logs-plugin:functionalTest --tests '*willConfigureKotlinJsBrowser' --rerun`.
  Compared the test XML duration and forwarded download lines. Each
  invocation ran Karma and checked browser phase output.

| Starting state | Preparation | Browser case | Downloads |
| --- | ---: | ---: | ---: |
| Empty | 0s | 105.03s | 347 |
| Separate read-only copy of outer modules | 37.04s | 69.18s | 0 |
| TestKit modules and build cache only | 2.04s | 50.46s | 0 |

- Discarded the 3.5 GB snapshot. A reviewer noticed the first two builds
  produced matching Kotlin DSL keys. Copied just the first home's
  `caches/modules-2` and `caches/build-cache-1` into a third empty home
  with `rsync -a`, excluding lock files and gc.properties. The roughly
  312 MB copy restored 41 Kotlin DSL compilations and Kotlin/JS test
  compilation and linking. The outer project and host caches were warm.
  These single observations establish reuse. Local copy times cannot
  predict GitHub upload and download costs.
- The [workflow](../../.github/workflows/main.yml) retains the
  [setup-gradle defaults](https://github.com/gradle/actions/blob/v4/setup-gradle/action.yml)
  and branch write policy. Added the two directories beneath a separate
  TestKit home for GitHub Actions. Only the [logging functional suite](../../plugins/mint-logs-plugin/build.gradle.kts)
  selects that home. Keep normal local builds on their existing path.
  Do not share outer Gradle properties, init scripts or daemon state.

- Parsed the workflow YAML and checked the restored paths against
  the functional test JVM property. Seeded the dedicated home from
  the browser-only run and invoked
  `GITHUB_ACTIONS=true ./gradlew :plugins:mint-logs-plugin:functionalTest --rerun`
  on JDK 21. All six cases passed. The XML showed 39 Kotlin DSL hits,
  real browser, Node and JVM execution. The nested builds fetched
  missing inputs including Node 23.9.0 and SLF4J. The opt-in timing
  fixture still observed the expected failed tasks and inspected each
  recording. Removed the temporary caches after verification.

- 2026-12-28 — Adapted the [ze-great-tools argument provider](https://github.com/robertfmurdock/ze-great-tools/commit/0e651a9fa534bb15f63bb226031131389bfd2399).
  Register it in both environments and mark the cache directory internal.
  Local runs pass no override. Kept both cache paths for the measured
  Kotlin DSL and compilation reuse.
- Ran `./gradlew :plugins:mint-logs-plugin:functionalTest --info` on
  JDK 21 with GITHUB_ACTIONS=true and then unset. All six cases passed
  using the dedicated home, confirmed by TestKit's daemon path. Both
  task cache keys were `a4914ef7a382463147893ff795629283`. The local
  task was up to date. Removed the temporary home after verification.
  `./gradlew check -q --console=plain` passed with 1,237 aggregate passes.

## Outcome

Keep the two TestKit cache paths. Check the first hosted save and a
subsequent restore on a logging cache miss. Compare transfer cost on
ordinary hits with the saved work when TestKit runs. Remove the added
paths if transfers dominate or the workflow does not restore them.
Local verification does not establish a Linux speedup.
