# Gradle and verification

## Verification

Use JDK 21 and the root wrapper. Start with the affected suite. For example,
a change to shared lifecycle behavior can start with

```sh
./gradlew :libraries:standard:jvmTest :libraries:async:jvmTest
```

Expand to affected targets. Check the module's plugins and [platform convention](../../convention-plugins/src/main/kotlin/com/zegreatrob/testmints/plugins/platforms.gradle.kts).
For example, `:libraries:async:jsNodeTest` and `:libraries:async:wasmJsNodeTest`
exercise different runtimes. Inspect task outcomes and test reports for the
intended scenarios. Distinguish executed tests from cached results, skipped
tasks and targets unavailable on this host.

Run `./gradlew check -q --console=plain` before handing off behavior, test or
build changes. The [root check](../../build.gradle.kts) aggregates the
[included builds](../../settings.gradle.kts). Report failures and meaningful
gaps. For research or documentation alone, check the relevant claims, examples
and links. A full build is unnecessary unless the change affects its output.

## Build logic and tooling

- Put module decisions in the owning build, recurring shared behavior in
  [convention plugins](../../convention-plugins) and cross-build orchestration
  at the root. Let CI request the outcome. Express prerequisites in Gradle
  by connecting producer outputs to consumer inputs through providers.
- Prefer lazy task registration and configuration. Ordering alone does not
  schedule a prerequisite. Keep independent work parallel and retain separate
  invocations where configuration inputs, runners or credentials require them.
- Before keeping a tool, name its recurring user, the gap in existing tasks
  and who maintains it. Extend the owning task or test first. Keep one-off
  probes untracked and preserve useful findings on the card. When the last
  use disappears, remove obsolete wiring, dependencies and documentation
  after checking external commitments.
- For Kotlin or JS dependency updates follow the
  [override cleanup instructions](../../AGENTS.md#dependency-override-cleanup).

## Dependency updates

Run `./gradlew updateDependencies` to reproduce the [daily update job](../../.github/workflows/gradle-update.yml).
It updates version catalogs and JavaScript development dependencies, refreshes
`javascript/package-lock.json` and migrates Biome when its locked version changes.
The [Node plugin](../../gradle/libs.versions.toml) follows normal plugin updates.
[Node](../../javascript/.node-version) follows LTS releases within the selected
major. npm follows stable releases within the major in
[`packageManager`](../../javascript/package.json). Edit the corresponding pin
to change majors. Kotlin/JS selects its own runtime.

The [convention plugin catalog](../../convention-plugins/gradle/libs.versions.toml)
supplies the temporary Maven overrides. Its updater keeps those modules on
their selected major and Guava on the JRE variant. The npm updater refreshes
the [Kotlin/JS resolution floors](../../convention-plugins/gradle/kotlin-js-resolutions.json)
within each selected major. A fresh Gradle invocation reads the updated
catalogs and floors to regenerate both Kotlin Yarn locks. Review the combined
diff before merging the single update PR.

## Publication

To reproduce the push comparison, use JDK 21, authenticated `gh` and a
checkout with full tag history. Confirm that `./gradlew previousVersion -q`
selects the intended stable release. For example, to compare with 12.9.1
and inspect what Actions would receive, run

```sh
match_file=$(mktemp)
GITHUB_ENV="$match_file" ./gradlew -q --continue -Pversion=12.9.1 \
    :compareRelease --github --reports=all --export-match
cat "$match_file"
```

Only a matching digest appends `FINGERPRINT_MATCHES_PREVIOUS=true`.
The project and publication reports explain differences. To replay saved
evidence, replace `--github` with `--directory=/absolute/path/to/saved` and
use the version that produced those files. Keep the aggregate digest, log
and both TSVs outside build outputs. Run `:validateGithubReleaseAssets`
with the stable candidate version to check the regenerated evidence and npm
tarball before release.

Check the [BOM](../../libraries/testmints-bom/build.gradle.kts), coordinates,
variants, plugin markers and generated artifacts relevant to the change.
Use a representative consumer to resolve the intended version, apply the
plugin or compile the generated API as appropriate. Check existing
[plugin tests](../../plugins-test) before adding a harness.

The [Linux workflow](../../.github/workflows/main.yml) runs versioned
`assemble check` separately from release. Reproduce relevant version inputs
when assessing packaging. Distinguish local checks, packaged artifacts and
actual availability to a consumer. Never trigger publication just to collect
verification evidence.
