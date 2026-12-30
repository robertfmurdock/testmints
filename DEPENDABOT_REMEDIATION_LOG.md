# Dependabot remediation

On 2026-12-07, GitHub reported 46 open alerts on Testmints (3 critical, 24 high,
15 medium, and 4 low). Forty covered the Kotlin/JS test installs in
[`libraries`](libraries/kotlin-js-store/yarn.lock) and
[`plugins-test`](plugins-test/kotlin-js-store/yarn.lock). The other six were
attributed to [`settings.gradle.kts`](settings.gradle.kts) in GitHub's dependency
graph. [Dependabot baseline](https://github.com/robertfmurdock/testmints/security/dependabot)

| Dependency | Baseline | Local result | Alert IDs |
| --- | --- | --- | --- |
| `brace-expansion` | 2.1.1 | 5.1.4 through `minimatch` | 55, 57, 59–62, 70–75 |
| `cross-spawn` | 7.0.6 | Removed when `glob` stopped depending on `foreground-child` | 84, 87, 89, 90, 92, 93 |
| `diff` | 7.0.0 | 8.0.4 | 28, 29 |
| `glob` | 10.5.0 | 14.0.8 | 83, 86, 91, 94 |
| `js-yaml` | 4.2.0 | 4.3.3 | 53, 54, 63, 64, 66, 67 |
| `minimatch` | 9.0.9 | 11.0.11 on the Mocha and glob paths | 80, 82, 85, 88 |
| `serialize-javascript` | 6.0.2 | 7.1.5 | 38, 39, 51, 52, 76, 77 |
| OkHttp / Okio | 3.14.9 / 1.17.2 | Removed with the distribution checksum plugin | 45, 44 |
| OpenTelemetry API | 1.41.0 | 1.67.0 on Kotlin's Swift Export worker classpath | 50, 78 |
| Bouncy Castle provider | 1.84 in Kotlin's publishing helpers | 1.87 on Kotlin's publishing helper classpath | 68, 69 |

The [JS test convention](convention-plugins/src/main/kotlin/com/zegreatrob/testmints/plugins/js-test-dependencies.gradle.kts)
applies Yarn resolutions under Mocha and across both paths to minimatch.
It records them as an input to Kotlin's generated root package manifest.
Kotlin's Mocha 11.8.0 runner and reporter stay
in place because TOOL-72 found a reporter startup failure with Mocha 12.
The production JS workspaces do not declare Mocha. Remove each resolution once
Kotlin's bundled test runner resolves a version outside the affected ranges.
Use the existing `./gradlew kotlinUpgradeYarnLock` task to regenerate both JS
locks.

The [wrapper update workflow](.github/workflows/update-gradle-wrapper.yml)
passes the official distribution checksum to Gradle's wrapper task, then
validates the generated wrapper JAR and checksum before opening a PR.
The [multiplatform convention](convention-plugins/src/main/kotlin/com/zegreatrob/testmints/plugins/multiplatform.gradle.kts)
applies the OpenTelemetry override to the Swift Export worker and ktlint.
Review each path independently.
The [publication signing convention](convention-plugins/src/main/kotlin/com/zegreatrob/testmints/plugins/publication-signing.gradle.kts)
upgrades Bouncy Castle 1.84 in Kotlin's
`kotlinBouncyCastleConfiguration`. This configuration supplies Kotlin's
key generation and signing validation helpers. Testmints' signing convention
already resolves its own Bouncy Castle 1.87.

## Removing the temporary overrides

Review these overrides when Kotlin is upgraded or its bundled test runner or
publishing dependencies change. The version floors below cover the recorded
alerts. Check the current advisory ranges before removing a rule. Use an alert
ID from the table above to look up its range, for example:

```sh
gh api repos/robertfmurdock/testmints/dependabot/alerts/68 --jq '.security_vulnerability.vulnerable_version_range'
```

| Override | When it can be removed |
| --- | --- |
| [Mocha Yarn resolutions](convention-plugins/gradle/kotlin-js-resolutions.json) | A fresh resolution without the rule keeps `serialize-javascript` at 7.1.3 or newer, `diff` at 8.0.3 or newer, `glob` at 14.0.6 or newer, `minimatch` at 11.0.25 or newer, and `js-yaml` at 4.3.2 or newer, or drops the affected packages. Also check every remaining `cross-spawn` and `brace-expansion` entry against the advisory ranges. Kotlin's reporter must start and preserve the test results. |
| [Node plugin Jackson platform](javascript/build.gradle.kts) | The plugin classpath independently resolves Jackson core and databind outside the reported ranges (2.18.11 or newer on the 2.18 line), or drops them. |
| [ktlint rules](convention-plugins/src/main/kotlin/com/zegreatrob/testmints/plugins/multiplatform.gradle.kts) | Remove each rule separately when ktlint drops the dependency or selects a patched version itself. Check for Guava 33.7.2-jre or newer, OpenTelemetry API and context 1.67.0 or newer and `at.yawk.lz4:lz4-java` 1.11.4 or newer. No release under `org.lz4` covers all eight alerts. |
| [Swift Export OpenTelemetry rule](convention-plugins/src/main/kotlin/com/zegreatrob/testmints/plugins/multiplatform.gradle.kts) | Without the rule, the Swift Export worker resolves OpenTelemetry API 1.67.0 or newer with its matching context version, or drops OpenTelemetry. |
| [Kotlin publishing helper rule](convention-plugins/src/main/kotlin/com/zegreatrob/testmints/plugins/publication-signing.gradle.kts) | Without the rule, Kotlin's publishing helpers resolve `bcprov-jdk18on` 1.85 or newer with the matching Bouncy Castle modules, or drop the affected dependency. |

For Yarn, remove candidate resolutions individually and regenerate the two
tracked JS locks in a disposable checkout of the candidate change. Delete
`libraries/kotlin-js-store/yarn.lock` and
`plugins-test/kotlin-js-store/yarn.lock` in that checkout before running
`./gradlew kotlinUpgradeYarnLock` so Yarn resolves without the old pins.
Inspect both locks, including the paths through `glob` and `minimatch`.
Run `./gradlew check dashboardTestSummary` and compare the Kotlin/JS test
results with a run using the overrides on the same checkout. If all Yarn
resolutions can go, remove the JS test convention, its two applications and
the resolution file along with its npm updater, workflow and fixture references.
The root lock refresh task still serves the regular dependency update workflow.

For the Gradle rules, remove the candidate block. If no other tool needs its
[catalog entry](convention-plugins/gradle/libs.versions.toml), remove it and
its [version selector entry](convention-plugins/build.gradle.kts). Keep
Bouncy Castle for signing while the convention still uses it. Check the affected
classpaths before running the composite checks:

```sh
./gradlew :javascript:buildEnvironment
./gradlew :libraries:standard:dependencies --configuration ktlint
./gradlew :libraries:standard:dependencyInsight --configuration swiftExportClasspathResolvable --dependency io.opentelemetry
./gradlew :plugins-test:mint-action-test:dependencyInsight --configuration swiftExportClasspathResolvable --dependency io.opentelemetry
./gradlew :libraries:action:dependencyInsight --configuration kotlinBouncyCastleConfiguration --dependency org.bouncycastle
./gradlew :plugins:mint-logs-plugin:dependencyInsight --configuration kotlinBouncyCastleConfiguration --dependency org.bouncycastle
./gradlew :convention-plugins:check
./gradlew check dashboardTestSummary
```

If Kotlin removes a configuration, confirm the old dependencies are absent
from the generated Gradle dependency snapshot as well. After a cleanup lands,
check the default-branch Dependabot alerts again. The native wrapper checksum
workflow is the replacement for the removed checksum plugin and needs no
override cleanup.

## Verification

- Compared every version in both regenerated locks with all 40 npm alert ranges.
  Each alert's package is absent or outside the affected range. The Wasm lock
  is unchanged.
- Repeated the Gradle refresh and compared SHA-256 digests for all three locks.
  A fresh Yarn install starting without a lock resolved the same patched
  versions. Its only difference was the unrelated `yargs` patch release
  17.7.3, so the tracked 17.7.2 was retained. Generated manifests placed Mocha
  in 11 library test workspaces and one plugin test workspace.
- `buildEnvironment` confirmed that the root classpath no longer contains
  OkHttp or Okio and resolves Bouncy Castle 1.87. `dependencyInsight` confirmed
  OpenTelemetry API and context 1.67.0 in `:libraries:standard` and
  `:plugins-test:mint-action-test`.
- A local run of GitHub's Gradle dependency snapshot task confirmed that the
  complete graph excludes OkHttp, Okio, OpenTelemetry 1.41.0 and Bouncy Castle
  1.84. It includes OpenTelemetry 1.67.0 and Bouncy Castle 1.87.
- Regenerated a Gradle 9.9.3 wrapper in a temporary project using the workflow's
  wrapper command. The generated distribution checksum matched the published
  checksum and the existing Testmints pin.
- The baseline `./gradlew check dashboardTestSummary` passed with 776 tests
  (724 libraries, 44 plugin integration, 5 plugin functional, 3 build
  convention).
- The final `assemble check dashboardTestSummary` passed on Gradle 9.9.3
  and Corretto 21.0.1 with the two Apple compile exclusions from CI. The
  dashboard matched all four baseline counts, including 192 Kotlin/JS Node
  tests in the underlying XML. All five Mint Logs functional tests passed.
  The test logs show Gradle-managed Node 23.9.0 and 24.22.1, both within the
  patched packages' engine requirements.
- After the Bouncy Castle follow-up, `./gradlew check dashboardTestSummary`
  passed with all 776 tests and no Apple compile exclusions.

## GitHub closeout

GitHub marked the 40 npm alerts fixed after indexing `2d399d4` on `master`.
The first Gradle submission closed the four OkHttp, Okio, and OpenTelemetry
alerts. The submission for `d794f09` reported Bouncy Castle 1.87 and closed
the remaining two alerts. On 2026-12-07 the Dependabot API returned zero open
alerts and confirmed all 46 baseline IDs as fixed. No alerts were dismissed.
[First Gradle submission](https://github.com/robertfmurdock/testmints/actions/runs/47919569564)
and [follow-up Gradle submission](https://github.com/robertfmurdock/testmints/actions/runs/47920429948).

```sh
gh api --paginate 'repos/robertfmurdock/testmints/dependabot/alerts?state=open&per_page=100'
```

## December 30 follow-up

[GitHub](https://github.com/robertfmurdock/testmints/security/dependabot) reported
27 alerts on `6b7d2a9`. The local Gradle snapshot and Kotlin/JS locks show
the following changes.

| Alerts | Path | Before | After |
| --- | --- | --- | --- |
| 104–117 | Gradle Node plugin → Jackson core and databind | 2.14.2 | 2.18.13 |
| 95–102 | ktlint → Kotlin analysis → LZ4 | org.lz4 1.7.1 | at.yawk.lz4 1.17.1 |
| 103 | ktlint → Kotlin analysis → Guava | 33.3.1-jre | 33.7.2-jre |
| 50, 78 | ktlint → Kotlin analysis → OpenTelemetry API | 1.41.0 | 1.67.0 |
| 118, 119 | Mocha and glob → minimatch | 11.0.11 | 11.0.31 |

The Swift Export rule still worked. The older OpenTelemetry version arrived
through ktlint. Raising only Mocha's direct minimatch floor left glob's
locked copy at 11.0.11, so the Yarn rule covers both paths. Check GitHub
again after the default branch and Gradle submission update.
