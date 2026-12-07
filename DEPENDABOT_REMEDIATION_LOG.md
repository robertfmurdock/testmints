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
applies Yarn resolutions under Mocha and records them as an input to Kotlin's
generated root package manifest. Kotlin's Mocha 11.8.0 runner and reporter stay
in place because TOOL-72 found a reporter startup failure with Mocha 12.
The production JS workspaces do not declare Mocha. Remove each resolution once
Kotlin's bundled test runner resolves a version outside the affected ranges.
Use the existing `./gradlew kotlinUpgradeYarnLock` task to regenerate both JS
locks.

The [wrapper update workflow](.github/workflows/update-gradle-wrapper.yml)
passes the official distribution checksum to Gradle's wrapper task, then
validates the generated wrapper JAR and checksum before opening a PR.
The [multiplatform convention](convention-plugins/src/main/kotlin/com/zegreatrob/testmints/plugins/multiplatform.gradle.kts)
applies the OpenTelemetry override only to the Swift Export worker. Remove the
override once Kotlin's worker brings OpenTelemetry API 1.67.0 or newer.
The [publication signing convention](convention-plugins/src/main/kotlin/com/zegreatrob/testmints/plugins/publication-signing.gradle.kts)
upgrades Bouncy Castle 1.84 in Kotlin's
`kotlinBouncyCastleConfiguration`. This configuration supplies Kotlin's
key generation and signing validation helpers. Testmints' signing convention
already resolves its own Bouncy Castle 1.87.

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

## GitHub closeout

GitHub marked the 40 npm alerts fixed after indexing `2d399d4` on `master`.
Reproducing GitHub's Gradle dependency submission traced Bouncy Castle 1.84
to Kotlin's publishing helpers. Check the six Gradle alert IDs against the
updated default-branch snapshot after the follow-up lands. No alerts were
dismissed.

```sh
gh api --paginate 'repos/robertfmurdock/testmints/dependabot/alerts?state=open&per_page=100'
```
