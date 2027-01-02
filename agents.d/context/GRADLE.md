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
selects the intended stable release. For example, to compare with 12.9.4
and inspect what Actions would receive, run

```sh
result=$(mktemp)
GITHUB_OUTPUT="$result" ./gradlew -q -Pversion=12.9.4 \
    -PfingerprintReleaseDecision=true :compareRelease --github --reports=all
cat "$result"
```

Only a successful comparison with exactly one `decision=unchanged` or
`decision=changed` permits version selection. Other outputs such as
`build-scan-url` can appear alongside the decision. Use a fresh output file
for every attempt and discard it if Gradle fails. The project and publication
reports explain differences. Decision mode requires `--github`. For offline
diagnosis with the original producer versions, omit
`-PfingerprintReleaseDecision=true` and use
`--directory=/absolute/path/to/saved`. Keep the aggregate digest, log and
both TSVs outside build outputs. Run `:validateGithubReleaseAssets`
with the stable candidate version to check the regenerated evidence and npm
tarball alongside the approved `build/publications.zip` before release.

Check the [BOM](../../libraries/testmints-bom/build.gradle.kts), coordinates,
variants, plugin markers and generated artifacts relevant to the change.
Use a representative consumer to resolve the intended version, apply the
plugin or compile the generated API as appropriate. Check existing
[plugin tests](../../plugins-test) before adding a harness.

The [Linux workflow](../../.github/workflows/main.yml) runs versioned
`check` separately from `release`. Every push runs `assemble` and the
packaged npm consumer checks. Reproduce relevant version inputs
when assessing packaging. Distinguish local checks, packaged artifacts and
actual availability to a consumer. Never trigger publication just to collect
verification evidence.

### Preview Maven and Gradle plugin versions

Use JDK 21 and a clean checkout. Choose a directory outside the checkout
for the previous release. Put the verified Fingerprint release record at
`$baseline/release.record` and unpack the matching Maven repository at
`$baseline/repository/` (with `com/` directly inside). Use the archived
release files or a verified mirror of the delivered coordinates, including
both plugin markers, metadata and classified artifacts. Verify checksums
against trusted release evidence first. Fingerprint 6.0.0 checks that retained
files exist locally. It cannot authenticate them or prove registry delivery.

If the last verified release used one version throughout and has no record,
capture one at that revision with the original targets and toolchain.
For older tags, apply just the Fingerprint 6 upgrade and preview wiring
locally first. Check the rebuilt files against the verified release before
using the record. A GitHub aggregate digest alone is insufficient.

```sh
baseline=/absolute/path/to/previous
previous=12.9.1
./gradlew --no-configuration-cache -Pversion="$previous" \
    :captureUniformRelease --uniform-version="$previous" :preparePublicationAudit
./gradlew --no-configuration-cache -Pversion="$previous" \
    :libraries:publish :plugins:publish --dry-run \
    -I build/publication-audit.gradle -PfingerprintRepository=sonatype
cp build/uniform.record "$baseline/release.record"
```

The dry run checks Maven inventory coverage. Keep the same checkout path
and targets when switching to the proposed revision. Build at the previous
comparison version so generated plugin sources and metadata remain comparable.
Supply a fresh version only as the candidate.

```sh
./gradlew --no-configuration-cache -Pversion="$previous" \
    -PpublicationBaseline="$baseline" :planSelectivePublication --candidate=12.9.2
cat build/selective/plan.tsv
```

Read the coordinate, assigned version, action, reason and producing build,
project and publication. A `retain` row keeps its previous version. For an
`advance` row, follow `references` through dependencies, constraints or
multiplatform links until `files` identifies the changed outputs. If a file
is missing, restore it from the verified repository and rerun the preview.
Only use a successful plan. The preview excludes npm, requires no publishing
credentials and does not stage, upload or change the release workflow.

### Verify and stage a mixed release locally

Use curl and gpgv. Start with a fresh baseline directory and
the independently approved `release.record`. For a mixed release also copy
the matching approved `staged.sha256`. The record's comparison hashes alone
cannot identify files delivered at other versions. Set `keyring` to an
absolute path to a binary public keyring exported with `gpg --export` from
independently trusted signing fingerprints, including the candidate signer.
Never select trusted keys from the downloaded signatures.

For [12.9.2](https://github.com/robertfmurdock/testmints/releases/tag/12.9.2),
use the uniform capture above. Check every captured row against the verified
GitHub release asset before fetching. Stop on any difference.

```sh
grep -E '^:(libraries|plugins)' "$baseline/release.record" | LC_ALL=C sort > "$baseline/captured.tsv"
tail -n +2 "$baseline/publication-fingerprints.tsv" | LC_ALL=C sort > "$baseline/released.tsv"
diff -u "$baseline/released.tsv" "$baseline/captured.tsv"
```

Keep the original comparison version across mixed releases. Use a new
candidate each time. Fetch once into a directory without `repository/` or
`portal/`. Use `:verifyPublicationBaseline` instead to recheck existing
copies offline. Both tasks verify the approved hashes and detached signatures.
The Portal regenerates unsigned marker POMs. Check their marker coordinates
and sole implementation dependency against the signed Central markers.
The other Portal files must match Central byte for byte.

```sh
comparison=12.9.2
candidate=12.9.3
./gradlew --no-configuration-cache -Pversion="$comparison" \
    -PpublicationBaseline="$baseline" -PselectiveKeyring="$keyring" :fetchPublicationBaseline
./gradlew --no-configuration-cache -Pversion="$comparison" \
    -PpublicationBaseline="$baseline" :planSelectivePublication --candidate="$candidate"
cat build/selective/plan.tsv
```

After reviewing the plan, supply the usual signing credentials and run
staging alone. It writes the advanced publications into the local Maven
repository and verifies the retained and new files before recording hashes.

```sh
./gradlew --no-configuration-cache -Pversion="$comparison" \
    -PpublicationBaseline="$baseline" -PselectiveKeyring="$keyring" :stageSelectivePublication
```

For a local retry preserve the checkout, plan, build directory and repository.
Investigate missing files or mismatches before retrying. Keep the successful
`build/selective/release.record` and `build/selective/staged.sha256` together.
They establish local staging only. Before using them for the next release,
verify delivery with a fresh fetch into a separate directory. Local staging does not resume hosted writes.

### Automatic stable releases

Snapshots rehearse the stable publication on every push. Use JDK 21, GnuPG
with `gpgv`, and a fresh checkout with full tag history. Keep the same
workspace across all four requests.

The [Build workflow](../../.github/workflows/main.yml) serializes pushes
and manual recovery by ref. Keep the built-in token with `contents: write`,
`statuses: write` and `id-token: write`, plus the existing signing and registry
secrets in Actions.

1. Run `./gradlew determineReleaseVersion` in decision mode at the tag
   selected by `:previousVersion`. Give Fingerprint a fresh `GITHUB_OUTPUT`
   file. `:calculateVersion` waits for Fingerprint's report and forces a
   snapshot on a verified match. Missing or ambiguous decisions fail the build.
   [`preparePublicationBaseline`](../../convention-plugins/src/main/kotlin/com/zegreatrob/testmints/plugins/ReleaseBaseline.kt)
   restores the previous immutable release and verifies the signed registry files.
   It saves the previous tag, peeled commit and original Maven comparison
   version in `build/previous/comparison` for subsequent Gradle requests.
2. Run `./gradlew planPublication -Pversion="$TAGGER_VERSION"`. It runs
   `:planSelectivePublication` and `:stageSelectivePublication` in separate
   builds at the comparison version. Fingerprint reads the plan while
   configuring staging. Check the version and reason
   for each coordinate in the plan. Fingerprint validates the origin archives
   and delivery history. TestMints checks the Central and Portal files and
   signatures against the [trusted key](../../gradle/publication-key.asc)
   (`7DABA074279AF589474022C770AE01B343287D2F`). The reviewed 12.9.2 report
   authenticates pre-archive coordinates. Later origins require immutable
   archives. For snapshots, Gradle removes `-SNAPSHOT` for planning and
   advances the patch if that would reuse the previous tag. It generates
   a disposable signing key, adds its public key to a temporary copy of
   the trusted keyring and stages locally. The ZIP and digest go under
   `build/rehearsal/`. Stable staging uses the release key and leaves
   `build/publications.zip` with its digest under `build/stable/`.
3. Run `./gradlew check -PpublicationBuild -Pversion="$TAGGER_VERSION"`.
   Assembly and tests use the actual version. The isolated npm consumers
   install a tarball with the snapshot suffix removed. A successful check
   verifies the ZIP against the staged digest and records the checked
   version and digest in the corresponding directory.
4. Run `./gradlew release -PpublicationBuild -Pversion="$TAGGER_VERSION"`
   with `--continue` and a fresh Gradle process. Snapshot writers recheck
   the rehearsal and publish only the original snapshot version to Sonatype.
   The following steps apply only to stable versions.

   The master head, latest release, checkout,
   staged digest and published tag must match. GitHub receives the ZIP,
   uniform comparison evidence and npm tarball. GitHub publication gates
   npm, its status and Maven delivery. A failed npm attempt fails the job
   but leaves Maven eligible. Gradle recovers the approved ZIP from GitHub
   before it submits Central files or plugins.

Delivery history lives in commit statuses on the **release tag’s commit**.
Look for `distribution/<version>/Central`, `distribution/<version>/Portal/<plugin-id>`
and `distribution/<version>/npm`. The newest status for each exact context
wins. Central and Portal record pending before submitting, then success
after acceptance. A pending status described as `Awaiting first submission`
means the upload has yet to start. Recovery still recognizes destinations
deferred during the former quota pause.

### Recover a published release

Use **Build → Run workflow** on `master` with the exact published version.
This runs `./gradlew release` with the recovery action. The manual workflow
does not apply Tagger or rebuild the candidate. For npm, Gradle checks the
original commit status and passes the release SHA to the asset verifier.
The runner selects the pinned npm CLI during setup.
Check its commit statuses, workflow logs and registries before retrying.
Use the same archive throughout. If history cannot be read, restore access
before retrying.

| Recovery | When to use it |
| --- | --- |
| `npm` | Verify the exact npm target from the published tarball. For a confirmed missing upload, follow the [npm retry instructions](../../javascript/docs/publishing.md#retry-npm-delivery). |
| `verify` | After propagation, read back Central and Portal, verify signatures and compare generated markers. Writes no delivery state. |
| `deliver` | Continue unattempted or deferred work after a pause or npm failure. Pending responses block replay. |
| `staging-clear` | Confirm no Central upload, publication, propagation or competing writer is pending. Check for interrupted setup below. The runner compares public files and submits only entirely absent modules. Partial files and conflicts stop recovery. |
| `accepted` | Enter the pending plugin ID. Confirm its marker and implementation are available. The runner checks both before recording success. |
| `cleared` | Enter the pending plugin ID only after confirming absence **and no pending Portal review**. Selecting this action authorizes one retry. Public files must also be absent. |

If publication stopped before the first Central status and some or all
Portal statuses are missing, check that any recorded plugins still say
`Awaiting first submission`. Confirm **no pending Portal review** for
every missing plugin before using `staging-clear`. The runner checks
that all missing plugins are absent from the Portal before it fills in
their statuses. It then checks Central as usual.

Use `com.zegreatrob.testmints.action-mint` or
`com.zegreatrob.testmints.logs.mint-logs` for a Portal decision. A clearance
is consumed before submission. If an upload stops again, inspect it again.
If GitHub publication itself stopped, inspect the tag and draft before
continuing. Recovery rejects drafts and requires the approved digest.
Run `verify` after delivery and resolve the released plugin IDs and BOM
from a clean consumer. Submission success alone cannot prove availability.
