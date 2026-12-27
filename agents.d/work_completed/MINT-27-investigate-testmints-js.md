# MINT-27 — Investigate bringing testmints-js into TestMints

## Goal

Decide how maintainers could work on Kotlin and TypeScript in one checkout
while keeping both sets of consumers working.

## Flow

1. Try a JavaScript-only change in a checkout with both projects.
2. Trace what would run for review and release in each ecosystem.
3. Identify what maintainers must transfer before retiring the sibling repository.

## Constraints and acceptance evidence

Use disposable copies for experiments. Leave both histories and release
settings untouched. Demonstrate whether npm checks and packaging work from
a subdirectory and identify any collisions with Kotlin tooling. Do not publish.

## Plan

Compare build, release and maintenance boundaries. Rehearse the proposed
layout and record a recommendation, alternatives and migration checks.

## Execution log

- Started from testmints master at 1ab28ae and testmints-js main at 9708b4b.
- Confirmed both branch tips with `git ls-remote` over HTTPS. The sibling's
  local tags stopped at 0.0.19. Remote 0.0.20 peels to 9708b4b and
  `npm view @continuous-excellence/testmints-js version` returned 0.0.20.
  Recheck all three before choosing a cutover version.
- Cloned TestMints under a temporary directory and extracted
  `git -C ../testmints-js archive HEAD` into the clone's `javascript/`.
  No sibling checkout, generated files or installed dependencies inside it.
  Ran npm commands there. The first check had four failures because macOS
  denied Chromium startup in the sandbox. With browser access, Node 24.16.0
  and CI's npm 11.19.1, `npm ci` and `npm run check` passed Biome, both
  type checks and all 173 tests across 16 files. `npm run cards -- list`
  found both active investigations, JMIN-6 and JMIN-8.
- With RELEASE_VERSION=0.0.21 as a local probe, ran `npm run release:pack`
  and `npm run release:verify -- .release/*.tgz`. The isolated consumer
  imported the core, Vitest, Playwright and reporter exports, checked
  lifecycle order and exercised the CLI. It doesn't import the /node entry.
  `node scripts/compare-release.mjs @continuous-excellence/testmints-js .release/*.tgz`
  reported publish=false against 0.0.20. It ignores version and devDependencies.
  Changing only repository.url and repository.directory and repacking produced
  publish=true with package.json as the sole difference.
- Before adding any JS tags, `git describe --tags --abbrev=0` from javascript/
  found 12.8.4. `npm run --silent release:version` returned 12.8.5-SNAPSHOT
  with dirty tree and branch warnings. The sibling's .tagger expects main.
  Changing that to master alone would still leave the Kotlin version base.
- In the clone only, fetched the old JS release as js-v0.0.20 and placed a
  lightweight js-v0.0.21 on master HEAD. Plain Git describe now chose
  js-v0.0.21. Root `./gradlew previousVersion -q --no-configuration-cache`
  still returned 12.8.4 and calculateVersion returned 12.8.5-SNAPSHOT
  (dirty). This tests tag selection, not a clean release or a merge of histories.

- RoB chose a shared version with unchanged npm releases skipped and
  required preservation of Git history. This supersedes the initial
  independent-version and snapshot-import recommendations.
- Checked Coupling's cli/README.md and NpmPackageTasks.kt at ad849d9ad35c.
  Its CLI verifies the tarball, resolves npm latest once per attempt and
  compares that exact release. Equal packages succeed without publishing.
  Coupling ignores only the manifest version. Keep testmints-js's existing
  devDependencies exclusion unless we want tooling-only bumps published.
- Repeated the pack and consumer checks on a clean export with a hypothetical
  RELEASE_VERSION=12.8.5. The comparator returned publish=false against
  0.0.20. After appending a line to README.md and repacking at 12.8.5,
  it returned publish=true and named only README.md.
- Rehearsed a separate import in a temporary clone. Fetched main with
  --no-tags, ran `git merge -s ours --no-commit --allow-unrelated-histories FETCH_HEAD`
  then `git read-tree --prefix=javascript/ -u MERGE_HEAD`. The pending
  second parent was 9708b4b with 143 reachable commits absent from master.
  The staged javascript/ tree and source root had identical Git object IDs
  (26dba59cf9172284eb02284217254cdf32a7a90f, 117 files). Stopped before
  committing. The merge alone would omit the files, so verify both the
  tree and ancestry.
- Tried a fifth included build in a disposable clone. Added javascript/
  to settings, applied Gradle's base plugin there and connected root
  assemble/check to their included-build counterparts. Two Exec tasks
  shared an npm ci prerequisite and called npm run build/check.
  `./gradlew :javascript:assemble` built dist with host npm.
  `./gradlew :assemble :check --dry-run` selected npmCi once, npmBuild
  and npmCheck. Both stored configuration cache entries. This did not
  run the full check through Gradle or exercise release wiring.

- Probed generateFingerprint in a disposable standalone Gradle build with
  [the pinned plugin](../../gradle/libs.versions.toml) (5.11.1). Built once,
  packed at 12.8.5 and 12.8.6, then added a README line and packed at
  12.8.7. Default discovery produced the same digest for all three. Feeding
  candidate.tgz to publishedArtifacts produced three different digests
  even with the filename held constant. Feeding a generated contents.json
  to FingerprintTask.sources produced 3fc2adf3eaf6, 3fc2adf3eaf6 and
  0198b8dc7302 (prefixes). The probe sorted packed paths and recorded
  executable bits and content hashes, canonicalizing package.json without
  version and devDependencies. This tested local inputs only.

## Outcome

**Use one TestMints version and publish npm only when its contents change.**
Keep javascript/ as a self-contained npm project with its existing package
name, exports, CLI, lockfile, examples, README and 2026 Continuous Excellence
MIT notice. Share reviews, issues and the work queue. A submodule would
still need two changes to update the package and its
[skill reference](../../skills/testmints/references/javascript.md) together.

Root Tagger owns the version and the single release tag. If 12.8.5 changes
only Kotlin, npm stays at its last published version. If 12.8.6 changes JS,
publish 12.8.6 directly. Document the first jump from 0.0.x for consumers
with pinned versions or restrictive ranges.

### Build integration

Recommend a fifth [included build](../../settings.gradle.kts) with Gradle
as the common entry point. This keeps JS task wiring next to the package
and follows the existing composite. Separate workflow-only builds would
leave root check incomplete. Translating npm scripts into Gradle would
duplicate the commands JS contributors already use.

- Route root assemble, check and clean to javascript/. Keep npm scripts
  authoritative for TypeScript, Biome, Vitest and package verification.
  Preserve direct npm use and focused Gradle tasks. Keep the Kotlin
  catalog updater and Kotlin formatting tasks scoped to their owners.
- Provision Node 24 and the package's pinned npm for JS independently of
  [Kotlin/JS](../../libraries/build.gradle.kts), which requests Node 23.9.0.
  Keep package-lock.json separate from Kotlin's Yarn locks. Make Chromium
  available for checks. Avoid reinstalling dependencies on every local run.
- Have the root request a versioned package from javascript/ and consume
  its verified tarball. Split the build out of release:pack when wiring it
  to Gradle so only one task writes dist. Keep probe and final outputs
  distinct. Keep registry checks fresh and publication credentials in
  the release job. Include JS results in root reporting without rerunning
  Vitest. Prove a failing JS check fails root check before cutover.

### Fingerprint integration

No plugin change is required. Extend the package comparator to emit a
deterministic manifest using the same rules it applies to npm latest.
Wire that output provider into generateFingerprint.sources in javascript/
and add javascript to root fingerprintConfig.includedBuilds. This lets the
existing aggregate detect JS-only releases without a preliminary registry
lookup. Retain changed-path diagnostics and the final npm comparison.
A previous GitHub release can exist even if npm publication failed, so
retain the explicit retry path. A reusable named manifest input with
per-entry diffs would improve the plugin if more packages adopt this.

### Cutover order

1. **Preserve history.** Freeze sibling changes and refresh both branch tips.
   Use the rehearsed two-parent subtree merge without squashing or rewriting
   commits. Keep adaptations separate. Ensure the PR merge retains both
   parents. From a fresh clone require `git merge-base --is-ancestor 9708b4b HEAD`
   using the actual pinned source SHA at cutover, and compare the import
   commit's javascript/ tree with the source root. Inspect old paths via
   the second parent. Inventory unmerged branches and preserve a full mirror
   including original tags. Keep legacy bare npm tags out of root Tagger.
   Check that old commit bump markers do not inflate the import version.
2. **Integrate checks with publication disabled.** Fold JS checks into
   root Gradle CI and move the updater to .github/workflows. Run npm
   steps in javascript/, point the
   npm cache at javascript/package-lock.json and upload evidence from
   javascript/check-results/test-summary.json. Distinguish the two CI
   summaries in dashboard collection. Keep Node 24, pinned npm, Chromium
   and the tested-SHA checkout. Replace main in branch guards, concurrency
   and updater PR bases. Run updater Git guards from
   the root, reject changes outside javascript/ and scope staging and
   duplicate-PR comparisons to the package. Review DEPENDENCY_UPDATE_TOKEN
   access before enabling auto-merge.
3. **Make maintenance discoverable.** Link the two READMEs, update the skill
   link, bugs URL, homepage and npm repository directory. Keep JS-specific
   commands and philosophy in nested guidance. Retain JMIN files and their
   lookup configuration for historical references. Carry JMIN-6 and JMIN-8
   into linked root MINT cards if still open, close the originals with links
   and use one MINT queue going forward. Inventory open issues and PRs,
   transfer or cross-link outstanding work and redirect new reports.
4. **Make JS changes eligible for a shared release.** The
   [Linux workflow](../../.github/workflows/main.yml) forces a snapshot
   when the [root build](../../build.gradle.kts) fingerprints match. Those
   cover libraries and plugins only. Include the normalized JS
   package manifest in the aggregate before deciding to force a snapshot. Preserve branch and
   snapshot restrictions. Leave Maven publication policy unchanged.
   Remove JS Tagger, its branch setup and separate tag steps. Pass the root
   TAGGER_VERSION as RELEASE_VERSION for the final stable pack. Verify it,
   compare afresh against the exact npm latest and publish that same tarball
   only on a difference. Fail on registry or archive errors. Serialize attempts
   and allow a retry from the tested release SHA if npm fails after tagging.
   If that version already exists, require matching contents before accepting
   the retry. Never overwrite a version or move latest backwards.
5. **Rehearse before switching publishers.** On clean CI checkouts exercise
   JS-only, Kotlin-only, mixed and unchanged pushes. Verify each release
   candidate and skipped job, including a Kotlin bump followed by a JS
   patch and the reverse. Compare Kotlin fingerprints at the same version,
   run versioned assemble/check, and smoke-test /node in addition to the
   existing npm verifier. Confirm the updater diff and dashboard evidence.
   No live CI, credentials or publication were exercised here.
6. **Switch once.** Disable old release and updater jobs, configure npm
   trusted publishing for the destination repository and workflow filename,
   then deliberately release the metadata change. Verify registry contents,
   provenance, installed package and remote tag before archiving the sibling.
   If blocked, keep the new publisher off and resume from the sibling after
   reconciling any changes. If already published, reconcile tags and fix
   forward with a new version. Never let both jobs publish the same package.

The next step is a dry run of the shared release decision on merged
history. No repository migration, remote changes or publication occurred.
