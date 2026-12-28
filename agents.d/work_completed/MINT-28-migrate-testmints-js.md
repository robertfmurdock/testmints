# MINT-28 — Migrate testmints-js into TestMints with its Git history

## Goal

Maintain Kotlin and TypeScript in one checkout, with one Gradle entry
point, one MINT queue and one release version. Preserve the JavaScript
commit history and keep @continuous-excellence/testmints-js available
under its existing name. Publish to npm only when the package changes.

## Flow

1. A contributor changes the TypeScript package under javascript/ and runs
   `./gradlew :javascript:check` or the existing npm scripts.
2. A reviewer runs `./gradlew assemble check` from the root and sees results
   for both implementations. A failing JS check fails the root check.
3. A Kotlin-only release leaves npm at its last published version. The next
   JS change can trigger a stable release on its own and takes that release's
   version, skipping intervening numbers.

## Constraints and acceptance evidence

- Preserve original commit IDs and both merge parents through integration.
  From a fresh clone, verify `git merge-base --is-ancestor <source-sha> HEAD`
  and compare `<import-sha>:javascript` with `<source-sha>^{tree}` before
  adaptations. Keep legacy npm tags out of the root version calculation.
- Preserve the package license, CLI, exports, types, lockfile and examples.
  Install the verified tarball outside the checkout and exercise the CLI,
  core, /node, Vitest, Playwright and reporter entry points.
- Rehearse the following on clean checkouts with publication disabled.
  Keep existing branch, snapshot and Maven publication rules.

  | Change | Expected release decision on master |
  | --- | --- |
  | Kotlin artifacts only | Shared release, skip npm |
  | Shipped JS only, including a README or executable-bit change | Shared release, publish npm |
  | Both implementations | One version and tag, publish npm once |
  | Only generated npm version or ignored devDependencies change | No release from JS |
  | Neither fingerprint changes | Snapshot, skip npm |

- Prove that failed registry reads and conflicting versions block npm
  delivery. Rehearse recovery after tagging and after an accepted upload.
  A retry must verify an existing package and avoid duplicate publication.

## Plan

1. Refresh both branch tips, tags and npm latest. Inventory outstanding
   branches, issues and PRs. Preserve a mirror with the original refs.
   Rehearse the [MINT-27 subtree import](MINT-27-investigate-testmints-js.md#cutover-order)
   on a disposable branch. Check version calculation against imported
   commit messages. Freeze sibling changes and repeat at the pinned tip
   for the actual import. Keep the merge separate from adaptations and
   ensure the integration method cannot squash or rebase away its ancestry.
2. Add javascript/ as a fifth included build. Connect assemble, check and
   clean to the root. Provision Node, pinned npm and Chromium for the npm
   scripts. Collect JS results without rerunning tests. Move dependency
   automation into the daily Gradle job. Use a single root task and PR for
   catalog, Yarn and npm updates. Keep npm edits inside javascript/.
3. Feed a deterministic manifest of packed files into the aggregate
   fingerprint using the [tested approach](MINT-27-investigate-testmints-js.md#fingerprint-integration).
   Reuse the package comparator's rules. Remove the separate JS version
   calculation and tagging. Pack at the root stable version, verify the
   tarball, compare against the exact version resolved from npm latest
   and publish those same bytes only on a difference. Serialize attempts.
   The [shared plugin proposal](https://github.com/robertfmurdock/ze-great-tools/issues/431)
   is optional. Do not wait for it.
4. Update both READMEs, the skill reference, package metadata and contributor
   guidance. Explain the npm version jump and gaps. Preserve JMIN lookup,
   move still-active work including JMIN-6 and JMIN-8 if open into linked
   MINT cards, and transfer or link outstanding issues and PRs.
5. Run the acceptance checks and review CI evidence. Coordinate the switch
   to npm trusted publishing for the destination workflow. Disable sibling
   automation before enabling its replacement. Verify the first changed
   release's tag, npm contents, provenance and installation before archiving
   the sibling. If cutover fails, keep only one publisher enabled and
   reconcile any partially delivered version before resuming.

## Execution log

- 2026-12-27 — Opened from [MINT-27](MINT-27-investigate-testmints-js.md).
  Next, record the current source and destination SHAs and rehearse the
  history-preserving import with release jobs disabled.

- 2026-12-27 — Remote master 1ab28aeb9d9ace73ed7dcb100223606e95794816
  (12.8.4 previous), main 9708b4b745789b787693a07953bc218ef3063fd7
  (0.0.20 tag and npm latest). Mirrored all sibling refs locally under
  `.git/mint28-mirror.git`. Its 58 non-main branches are updater branches
  with no open PRs. Destination had 32 branches, no open PRs and issue
  #708. Keep the sibling discussions linked during cutover, including
  [saved runs](https://github.com/robertfmurdock/testmints-js/issues/55),
  [resource costs](https://github.com/robertfmurdock/testmints-js/issues/56),
  [observers](https://github.com/robertfmurdock/testmints-js/issues/57),
  [comparison](https://github.com/robertfmurdock/testmints-js/issues/58)
  and [timings](https://github.com/robertfmurdock/testmints-js/issues/59).
- Rehearsed the signed two-parent import in a clone. Tagger calculated
  12.8.5-SNAPSHOT while ahead, then 12.8.5 with simulated matching upstream.
  Rechecked main and adopted the same signed commit 7c8a003c on a new
  integration branch. A fresh clone passed merge-base and both trees were
  26dba59cf9172284eb02284217254cdf32a7a90f. CI checks that ancestry.
  Sibling changes are not frozen. Recheck before merging without squash or rebase.
- Added the fifth included build and gated root workflows. Moved JMIN-6
  and JMIN-8 into [MINT-29](../work/MINT-29-operation-timings.md) and
  [MINT-30](../work/MINT-30-owned-tasks.md). Verified archived JMIN lookup.
  No repository secret named DEPENDENCY_UPDATE_TOKEN was listed. Check
  organization access and branch permissions before enabling the updater.
- Ran `./gradlew assemble check -Pversion=12.8.5` with 409 tasks executed,
  4 from cache and 626 up-to-date. Vitest passed 173 tests across 16 files
  and one JSON report produced the same counts. `:javascript:verifyRelease`
  installed the tarball outside the checkout, checked its version, all five
  entry points, lifecycle and CLI. Live read-only comparison against 0.0.20
  identified README.md and package.json. With a simulated registry and
  real packed archives, retry returned publish=false for matching 12.8.5,
  rejected a README conflict and failed closed on HTTP 503.

- Final `./gradlew check -q --console=plain --no-daemon` passed. Repeated
  `:javascript:verifyRelease collectResults -Pversion=12.8.5` and checked
  the collected JS report (173 passed) without a second Vitest invocation.
  Parsed both workflows and syntax-checked their shell steps. Ran the npm
  update step in a clean clone. No upgrades or lockfile changes were needed.
  The path guard flagged an unexpected TypeScript file. With deliberately
  invalid syntax in that disposable clone, root check exited 1 and named
  `:javascript:npmCheck` as the sole failing task.
- In a fresh clone of 02dd7c40 on simulated tracking master, Tagger chose
  12.8.5 and forced 12.8.5-SNAPSHOT. Compared `aggregateFingerprints` at
  12.8.4 before and after isolated changes. Unchanged and version plus
  devDependencies edits matched. A Kotlin exception message changed only
  the aggregate. A README edit, its executable bit alone and mixed changes
  changed both digests. Compared each packed fixture to the stable candidate
  using a simulated registry. Only the latter three requested npm delivery.
  Restored the clone to clean status.
- In that disposable clone only, tagged the tested SHA as 12.8.5 and ran
  the workflow tag check and delivery shell with stub npm transport.
  Simulated a lost response after storing the tarball. Retrying verified
  the existing version, with one upload total and byte-identical contents.
  This does not test hosted artifact transfer, OIDC or provenance.

- [Branch CI on ae63c78d](https://github.com/robertfmurdock/testmints/actions/runs/52174137906)
  passed 852 Kotlin and 173 JavaScript tests. The branch built a snapshot
  and skipped npm publication.
- 2026-12-27 — RoB requested one update job and Gradle task. The daily
  [dependency workflow](../../.github/workflows/gradle-update.yml) now uses
  `./gradlew updateDependencies`, one PR branch and the existing TESTMINTS_PAT
  and retry policy. This supersedes the separate npm schedule, token and
  updater variable. Disable the sibling updater before merging on master.
- Rehearsed the root task twice in a disposable clone. A simulated old
  Biome lock triggered migration from 2.6.11 to 2.6.12. npm also upgraded
  Work Cards from 5.28.0 to 5.29.0. Both Kotlin Yarn tasks ran after the
  catalogs were written. The repeat reused both configuration caches,
  found no further upgrades and skipped Biome migration. No dependency
  bumps from the rehearsal are included here. The workflow guard accepted
  combined catalog, Yarn and package edits and rejected an unrelated
  tracked README edit and an untracked file in separate probes.
  Root `check -q --console=plain` passed with 1,060 Kotlin and 173 JS
  tests reported locally. The scheduled PR job requires master.

- 2026-12-28 — Moved the remaining npm delivery decisions out of the
  workflow into [release.mjs](https://github.com/robertfmurdock/testmints/blob/d7725cd59f6bfd2deaeedde6d418a041da0ae3bd/javascript/scripts/release.mjs).
  The workflow still owns the tested SHA, tag, permissions and artifact.
  The default command only compares. The explicit publish path shares
  verification with retries and never loops over the upload.
- `./gradlew check :javascript:verifyRelease -Pversion=12.8.5` passed.
  The read-only comparison with 0.0.20 found README.md and package.json.
  In isolated npm simulations, unchanged contents skipped, rollback and
  conflict failed, and HTTP 503 blocked the initial upload. Review caught
  lost tolerance of transient post-upload reads. Retested with HTTP 503
  immediately after acceptance and verified the retry read the registry
  without a second upload. A separate lost-response rehearsal confirmed
  identical bytes and a single upload across two invocations. No live
  publication was attempted.

- 2026-12-28 — Pointed JavaScript contributors to the shared testing
  guidance, linked [executable lifecycle examples](../context/LIBRARY_DESIGN.md#lifecycle-ownership)
  and removed the nested Work Cards skill that still suggested a second
  queue. Historical JMIN lookup remains available. The Kotlin suites
  disagree on the label for a simultaneous exercise and context close
  failure. Standard exposes the exercise error as “Template teardown
  exception” and async as “Exercise exception”. These keys are observable
  through `CompoundMintTestException.exceptions`. Left their compatibility
  decision open and preserved both APIs. Verified the links and anchors,
  `npm run cards -- explain JMIN-6` and `./gradlew check -q --console=plain`
  with 1,060 Kotlin and 173 JavaScript tests reported locally.

- [Linux CI on b57668b1](https://github.com/robertfmurdock/testmints/actions/runs/52310331484)
  hit Vitest's five-second default while starting a real Playwright worker
  for the shared disposal failure example. Nearby subprocess examples took
  4–11 seconds. Only two worker examples lacked the suite's usual 15 seconds.
  Reproduced the same timeout with an untracked Node preload delaying the
  Playwright CLI by 5.1 seconds. With the file-level limit both worker
  examples passed under that delay. Confirmed the assertions still check
  the exact shutdown diagnostic and exit status, resource close order and
  count. The 500 ms Playwright timeout and explicit 60 second outer guards
  for stopped runners are unchanged. Root `check` passed locally, including
  all 173 JavaScript tests.

- 2026-12-28 — Disabled the sibling's Update npm dependencies and Check
  and publish workflows on GitHub. Verified both were disabled manually,
  no active runs or open PRs remained, and Dependabot was unchanged.
  Refreshed the private mirror and merged sibling main
  [1fe2d914](https://github.com/robertfmurdock/testmints-js/commit/1fe2d91476d095c2010cc42f431b9621d6270a57)
  under javascript/ without fetching tags. Resolved both manifest conflicts
  by taking Work Cards 5.29.0 and retaining the removal of standalone Tagger.
  `./gradlew check :javascript:generateFingerprint` passed with 1,060 Kotlin
  and 173 JS tests reported. The JS fingerprint stayed at `83e04919a58a`
  (prefix). Confirmed installed Work Cards 5.29.0 could explain JMIN-6.

- 2026-12-28 — Verified both imported commits in a fresh master clone.
  [Build 52326428797](https://github.com/robertfmurdock/testmints/actions/runs/52326428797)
  passed and tagged d7725cd5 as 12.8.6. Confirmed npm trusts only this
  repository's main.yml. [Delivery 52329333671](https://github.com/robertfmurdock/testmints/actions/runs/52329333671)
  published 12.8.6. The registry tarball matched the CI artifact byte for
  byte. Checked latest, provenance against the workflow, commit and SHA-512,
  and ran verify-release-package.mjs on the registry download in isolation.
- 2026-12-28 — Removed the temporary workflow and command-line opt-ins.
  Renamed the script so old rehearsal commands cannot upload. Exercised
  the job condition locally across 48 combinations. With a simulated registry,
  verified one upload, retry, unchanged content and failed lookup. Root
  `./gradlew check -q --console=plain --no-daemon` passed with 1,060 Kotlin
  and 173 JavaScript tests reported.

- 2026-12-28 — Confirmed the sibling main tip was still 1fe2d914 and
  reachable from master. No pull requests were open. Archived
  [testmints-js](https://github.com/robertfmurdock/testmints-js) and verified
  GitHub reports it archived. Its About section points to the maintained
  package. The five issues linked above remain readable in the archive.

## Outcome

TestMints now maintains both implementations and preserves the original
JavaScript history. The [npm release](../../javascript/docs/publishing.md)
follows the shared stable version whenever package contents change.
Verified the first publication at 12.8.6 and retired the sibling repository.
