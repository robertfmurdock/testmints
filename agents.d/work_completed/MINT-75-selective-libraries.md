# MINT-75 — Release libraries and Gradle plugins from one plan

## Goal

The normal stable release can ship a library, a Gradle plugin, or both.
Consumers using the BOM or a plugin ID get compatible versions. Unrelated
publications keep their last verified versions.

## Flow

Compare the checkout with the last delivered inventory. Review one plan
showing each assignment, why it changed and where it must be delivered.
Stage and verify the selected signed files. After approval, deliver them
to Central and the Plugin Portal as applicable. If delivery stops, resume
the outstanding work from the approved record. A clean checkout can
make the next comparison without repeating an accepted upload.

## Constraints and acceptance evidence

- Exercise the same selection and version wiring in normal checks and
  stable releases. Use local repositories in checks. Keep approval for
  external writes. Remove temporary switches and duplicate publishing paths.
- Change Minspy alone. Inspect its POM, module metadata, target links and
  BOM. Resolve it with a retained library. Expect no Portal submission.
- Change Action Mint and Mint Logs separately. Check implementation,
  marker and BOM versions. Apply each plugin by ID, run Action Mint
  processing and exercise Mint Logs JS hooks against retained libraries.
  No unrelated library upload or request for a missing candidate runtime.
- Change the processor and follow its published references through the
  plugin, marker and BOM. Exercise a combined change and verify that
  the selected files at each destination match the same assignments.
- Reject missing, altered or unverified retained files before upload.
  Interrupt Central, then separately fail the Portal after Central accepts
  files. Reconcile ambiguous responses and resume only outstanding writes.
- Preserve npm delivery and recovery, snapshot suppression and uniform
  comparison evidence. Keep signed delivery proof separate. Replay a
  second change and an unchanged checkout using the mixed record.
  Verify actual Central availability and Portal marker resolution on the
  next authorized release independently of GitHub assets.

## Plan

**Starting point after `a34b889f`.** The [root build](../../build.gradle.kts)
can plan and stage both Maven builds locally. Stable `release` still finalizes
with `publish`, which can schedule both bulk publishers. The
[push workflow](../../.github/workflows/main.yml) invokes `release` even
for snapshots. A green snapshot says nothing about stable recovery.

**First change — prove a retry from a clean checkout.** Add a local
scenario to ordinary `check` using the same delivery code that stable
releases will call. Start with the [6.0.0 replay example](https://github.com/robertfmurdock/ze-great-tools/blob/6.0.0/tools-plugins/src/test/kotlin/com/zegreatrob/tools/plugins/MavenRecoveryTest.kt)
and [PublishedDelivery contract](https://github.com/robertfmurdock/ze-great-tools/blob/6.0.0/tools/fingerprint-plugin/README.md#retry-delivery-from-a-published-release).
Use local writers and record actual submissions. A plan alone cannot catch
a duplicate upload.

1. Feed one approved mixed release from `libraries` and `plugins` into
   [PublishedDelivery](https://github.com/robertfmurdock/ze-great-tools/blob/6.0.0/tools/fingerprint-plugin/src/main/kotlin/com/zegreatrob/tools/PublishedDelivery.kt).
   Map each required module to its original release, complete Maven paths,
   bytes and digests including signatures. Keep the full set deployed at
   each origin, even superseded coordinates. Preserve the approved record,
   files and destination history outside the checkout. Reject substitutions.
2. Have Central succeed, Action Mint succeed and Mint Logs fail. Discard
   the checkout. Reload the same approved files and history. Assert zero
   repeat Central uploads and zero Action Mint submissions. Block uncertain
   Mint Logs retries until absence and no pending review are confirmed and
   an authorized operator records `CLEARED`. Retry only Mint Logs once.
   Run again and expect zero writes. Separately lose a Central response,
   reconcile before retrying and fail closed on unreadable history.
3. Trace the [current plugin publisher](../../plugins/build.gradle.kts)
   and root task graph. Replace bulk stable writes with the verified plan.
   Persist pending state before each submission and success only after
   acceptance. Preserve quota pauses, automated release checks, GitHub assets,
   npm promotion and retry, and snapshot behavior. Verify that a normal
   stable run cannot also schedule the old bulk writers.
4. Run the acceptance matrix above on JDK 21. Use
   `./gradlew :checkPluginMetadata :checkPluginConsumer` for consumer
   regressions and `./gradlew check -q --console=plain` for the full path.
   Document recovery and verify live delivery on the next authorized
   release. Do not publish to obtain test evidence.

**Mistakes to avoid**

- The loopback restriction belongs to one `selectivePublication` Portal
  client. Fingerprint 6.0.0 already supports delivery planning and replay
  for verified published releases. The caller supplies durable history
  and registry writes. Check the tagged callers linked at the end of the
  log before proposing an upstream change. No Tools upgrade, producer
  merger or separate plugin card is an established prerequisite.
- Keep one plan for libraries, plugin implementations, markers and BOM.
  Do not revive the opt-in library path or add a rollout flag that normal
  checks bypass. The [fixture](../../plugins-test/publication/local.gradle)
  injects assignments. It tests consumers but cannot prove real selection.
- Follow [baseline and staging instructions](../context/GRADLE.md#verify-and-stage-a-mixed-release-locally).
  Recheck the latest delivered release. Keep the comparison version fixed
  across mixed releases and generate plugin requests from assigned versions.
  A staged hash list or GitHub asset cannot prove registry acceptance.
  Check the Portal's unsigned generated markers against signed Central
  coordinates and verify implementation bytes at both destinations.

## Execution log

**Historical library-only experiment, removed on reopening.** The early
entries below describe superseded wiring. Resume from the Plan above.

- 2027-01-01 — [MINT-70](../work_completed/MINT-70-fingerprint-readiness.md)
  identified the gap between release assets and registry delivery.
  The [umbrella BOM](../../libraries/testmints-bom/build.gradle.kts) then
  assigned both plugin constraints the root version.

- 2027-01-01 — Fingerprint 6 rejects plugin markers on its Maven-only
  transport. Kept the complete preview as a compatibility check and used
  a signed libraries-only record for Central. Both plans must agree on
  every library. Retained plugin constraints use the uniform comparison
  version. Plugin advances stop before staging and remain MINT-76 work.
- In a disposable export on JDK 21, signed a 12.9.1 fixture with a
  temporary key. Captured the preview and verified library inventory
  against separate local copies. Added a constant in Minspy commonMain.
  Both plans advanced Minspy, its target publications and the BOM to
  12.9.2. Compared the POM and module constraints and followed every
  available-at link. A fresh Java consumer using only the fixture for
  TestMints resolved Minspy JVM 12.9.2, Standard and Report JVM 12.9.1.
- Simulated tag and release with a loopback Central service. The first
  export lacked Tagger's Git directory. After supplying it, the simulator
  lost the start response and the separate contribution task lacked a
  real Git HEAD. Corrected the HTTP fixture and used the saved journal
  with resumeSelectiveCentral. It discovered the open repository. After
  accepting a signature the service returned 503. The next resume read
  back the attempted paths, completed 188 distinct PUTs with no repeats
  or retained versions, and verified public payloads and signatures.
- Changing the retained Action JAR in the Central copy stopped planning
  with a delivery mismatch. Restored it. A clean export using the mixed
  record and proof retained all assignments for 12.9.3. Prepared another
  Minspy edit at 12.9.6 using the same 12.9.1 comparison. A fresh Gradle
  process with Kotlin and npm cache access resolved sandbox lock failures.
  Verified all three npm consumers, the uniform aggregate and both TSVs,
  matching plans and signed stage. Restored the attempt in a clean export.
  Approved release --dry-run selected only the expected library uploads
  and gated GitHub tasks on Central. No bulk Sonatype or Portal writer.
- Checked Bash syntax and parsed the workflow YAML. Exercised the shell
  handoff and plugin refusal with stub commands and captured plans.
  Root `./gradlew check -q --console=plain` passed on JDK 21, including
  cached results. No incoming card references or filename links found.

**Shared release work**

- 2027-01-01 — Reopened after review. The opt-in rehearsal passed while
  the default workflow still bypassed it and a plugin change blocked
  delivery. Removed the library-only workflow, script and rollout guide.
  Folded [MINT-76](../work_completed/MINT-76-selective-plugins.md) into this
  card. The earlier rehearsal remains evidence for Central alone.
  See the [card splitting guidance](../context/WORK_CHECKLIST.md#start).

- The [publication fixture](../../plugins-test/publication/local.gradle)
  used to replace runtime constraints after the plugins declared them.
  Supplying Fingerprint assignments instead exposed Mint Logs 1.4 asking
  for runtime 1.4 when the fixture supplied 1.3. Both plugin builds and
  the BOM now use publicationDependency for cross-build constraints.
  Generated plugin requests still follow their published constraints.
- Ran `:checkPluginMetadata :checkPluginConsumer` on JDK 21. Both passed.
  The BOM 1.7 example retains Action Mint 1.6 and Mint Logs 1.4. Removing
  just the Action Mint API constraint in a disposable module passed the
  original runtime-only assertion. The revised check caught the loss in
  apiElements and also checks runtimeElements and Maven dependency management.
  The fixture supplies assignments directly. It does not exercise selection
  or registry writes.

- Root `./gradlew check -q --console=plain` passed on JDK 21 including
  the Mint Logs functional suite. Checked both card lists, the merged
  outcome and relative links. Next, establish how to reconcile real
  Portal delivery with Central and verify the prior delivered inventory.

- 2027-01-01 — [CI for 4797d722](https://github.com/robertfmurdock/testmints/actions/runs/53160829916)
  passed. It selected 12.9.3-SNAPSHOT and ran 107 Sonatype publication
  tasks. The stable release task was skipped.

- Reconstructed the [12.9.2](https://github.com/robertfmurdock/testmints/releases/tag/12.9.2)
  uniform record (SHA-256
  `607a6acf66208e9b83a348b7603d99aa6e94fca2625d112a11ea266426e4fa8b`).
  All rows matched publication-fingerprints.tsv (SHA-256
  `5dae060cc07caedcd5f80d7af81a1651005c53e9028b9316d956b6cf4e99e622`).
  The publication and project reports reproduced locally. The aggregate
  differed in the main classpath directory size on macOS versus Linux.
  Kept the original evidence intact.

- Added [local fetch, verification and staging](../context/GRADLE.md#verify-and-stage-a-mixed-release-locally).
  Verified 474 Central payloads across 107 coordinates against the record
  and public key `7DABA074279AF589474022C770AE01B343287D2F`.
  Both plugins' ten Portal implementation files matched and verified.
  The Portal returns rewritten marker POMs and HTTP 404 for their signatures.
  Matched the two markers and their implementation dependencies to signed
  Central markers. Rejected an altered JAR and a changed Portal marker in
  separate local checks. Reverified the untouched snapshot.

- A staged consumer exposed PluginVersions.bomVersion stuck at 12.9.2
  when the plugin advanced to 12.9.3. Generate it from the assigned plugin
  version. Both plugins force the BOM forward through its constraints.
  Exercise the different comparison and assigned versions in root check
  and reject a valid marker pointing at an older implementation.

- Rehearsed signed staging in an isolated checkout with disposable keys.
  Each plugin change advanced only its implementation, marker and BOM.
  A processor edit also advanced the processor and its JVM publication
  with Action Mint. The combined processor, Minspy and Mint Logs change
  advanced 17 coordinates. Ran the Action Mint classpath and processing
  checks and Mint Logs JS dependency checks against the staged versions.

- Simulated Central acceptance and an incomplete Portal snapshot. Verification
  failed until the missing Mint Logs group was supplied. On the resulting
  mixed record an unchanged checkout retained all 107 coordinates. Changing
  only Minspy advanced its publications and the BOM while both plugins
  stayed at 12.9.7. The local hash inventory binds staged bytes to the
  record. It proves neither upload nor automated retry.

- Final JDK 21 `./gradlew check -q --console=plain` passed, including
  the publication metadata and consumer checks. Reverified the mixed
  snapshot and rejected a hash inventory paired with the wrong record.
  `./gradlew listWorkCards -q` lists MINT-75 as active.

- 2027-01-01 — Corrected the scope of the loopback limitation. It applies
  to the [selectivePublication Portal recovery client](https://github.com/robertfmurdock/ze-great-tools/blob/6.0.0/tools/fingerprint-plugin/src/main/kotlin/com/zegreatrob/tools/PortalDelivery.kt).
  Ze Great Tools uses PublishedDelivery in the same 6.0.0 tag to plan
  [Central recovery](https://github.com/robertfmurdock/ze-great-tools/blob/6.0.0/tools-plugins/src/main/kotlin/com/zegreatrob/tools/plugins/RecoverMaven.kt)
  and select [Portal submissions](https://github.com/robertfmurdock/ze-great-tools/blob/6.0.0/tools-plugins/src/main/kotlin/com/zegreatrob/tools/plugins/Distribution.kt).
  The caller performs uploads and records results.

- 2027-01-01 — Updated the handoff after `a34b889f`. The first missing
  evidence is a clean checkout retry using the shared delivery code.
  The earlier partial Portal snapshot only tested detection.

**Approved archive and retry**

- 2027-01-01 — GitHub still lists 12.9.2. This checkout lacks its tag
  and `previousVersion` returned 12.9.1. Preparation now requires agreement.
  Reconstructed the exact 12.9.2 record from the pinned report and checked
  the trusted public key fingerprint above. Reverified all 474 signed files
  and Portal evidence in both saved 12.9.2 and mixed rehearsal snapshots.
- The [archive](../../gradle/publication_release.py) binds each path and
  signature to the reviewed ZIP. It retains the complete original coordinate
  sets even when the next release supersedes some of them. Kept Fingerprint
  6.0.0 after inspecting [6.1.0](https://github.com/robertfmurdock/ze-great-tools/blob/6.1.0/agents.d/work_completed/TOOL-337-read-github-archives.md).
  Its read-only GitHubComparison expects a single archive producer and
  Central-v1 evidence. PublishedDelivery is unchanged.
- Added [clean checkout tests](../../convention-plugins/src/test/kotlin/com/zegreatrob/testmints/plugins/DeliveryTest.kt).
  A temporary duplicate submission failed two assertions. Review caught
  invalid Portal clearance reaching Central first. Moved validation earlier,
  tested accepted and absent plugins, checked durable pending state inside
  each writer, and paired a missing module with a conflicting signature.
  A full but edited history and a substituted archive stop before writes.
- Sealed the saved combined 12.9.7 rehearsal. Ran the standalone delivery
  code in fresh directories with local substitutes for GitHub, Central and
  Portal. One bundle contained 138 original payloads and signatures across
  the 17 advanced coordinates. After a lost Mint Logs response, ordinary
  replay blocked, clearance resubmitted only Mint Logs, and the final
  replay did nothing. Verified the read-only recovery path against the
  mixed snapshot. A separate offline Gradle rehearsal pointed
  PublishExistingTask at a loopback server with dummy credentials. Each
  request carried the correct ID and version and all ten implementation
  hashes matched. The server deliberately rejected both requests.
- Root check now runs Fingerprint on both generated manifests, changing
  the prior processor JAR hash. File placeholders exercise path presence
  only. The processor, JVM target, Action Mint implementation and marker
  and BOM advanced together. Consumer and metadata fixtures still test
  independently assigned versions. Stable and snapshot JDK 21 dry runs
  scheduled zero and 107 Sonatype uploads respectively. Neither scheduled
  bulk Portal submission. Stable retained GitHub and npm tasks.
- Parsed workflow YAML and checked shell syntax. The first focused JDK 21
  invocation passed the plugin consumer checks but reused a sandboxed
  daemon that could not open the Kotlin/Native lock. A fresh daemon passed
  `:checkPublicationSelection :convention-plugins:test` including all eight
  recovery tests. See [automatic releases](../context/GRADLE.md#automatic-stable-releases)
  and [recovery](../context/GRADLE.md#recover-a-published-release).

- JDK 21 `./gradlew --no-daemon check -q --console=plain` passed,
  including Mint Logs functional tests, with Kotlin/Native cache warnings.
  `:validateGithubReleaseAssets` at rehearsal version 12.9.7 accepted the
  six local assets. npm verified core, Vitest and Playwright consumers.
  This confirms packaging, not hosted delivery. Checked local links and
  anchors, both Portal requests against the archive and `git diff --check`.

**Follow the Ze Great Tools release workflow**

- 2027-01-01 — I initially required a separate history branch and a
  reviewer environment. Those choices would have blocked the normal
  release. RoB asked to follow Tools. Removed both requirements and the
  artifact handoff between jobs. Compared the [Tools workflow](https://github.com/robertfmurdock/ze-great-tools/blob/1540a58f6b312e66f2ef854088f9c82b349f1b27/.github/workflows/main.yml)
  and [status handling](https://github.com/robertfmurdock/ze-great-tools/blob/1540a58f6b312e66f2ef854088f9c82b349f1b27/tools-plugins/src/main/kotlin/com/zegreatrob/tools/plugins/DistributionHistory.kt)
  with its live 6.1.0 commit statuses. TestMints 12.9.2 already uses
  immutable GitHub assets with digests.
- The same checked job now plans, stages and publishes automatically.
  Retries use the tagged commit and the exact version prefix, with the
  newest status per destination across all pages. Replayed 12.9.7 with
  local GitHub and registry substitutes. A neighboring 12.9.70 success
  was ignored. A failed paginated read blocked clearance even with valid
  output. Central received 138 approved files once. Action Mint submitted
  once, Mint Logs twice including its cleared retry. Final replay wrote
  nothing. No hosted settings, statuses or registries were changed.

- The [status tests](../../gradle/test_registry.py) are part of root
  check. Confirmed that choosing the oldest status, ignoring a clearance
  or dropping `--slurp` each fails the first example. A read-only call
  through the new reader returned the correct Central, Fingerprint Portal
  and npm successes for Tools 6.1.0. Parsed workflow YAML, checked each
  Bash step and verified local links and anchors.
- I overlapped two Gradle checks while updating the tests. Both wrote
  the Mint Logs functional test report, causing EOF and missing temporary
  result file errors. Stopped overlapping verification and reran the
  complete check in isolation. JDK 21
  `./gradlew --no-daemon check -q --console=plain` passed with reused
  outputs, including the status checks and a fresh Mint Logs report.
  All nine delivery cases and four GitHub status cases passed.

- I missed an interruption between publishing the immutable release and
  recording the first Portal statuses. Reproduced it with only npm
  recorded. Two new tests failed with missing Portal history before
  recovery could inspect either registry.
- `staging-clear` can now finish initialization when Central has no
  status and all recorded plugins await first submission. The operator
  must first exclude pending Portal review for missing plugins. The
  runner checks every missing plugin for absence before recording any
  of them and reconciles Central against public bytes. Ordinary replay
  still stops on missing evidence.
- Fresh readers identified gaps around checking just one plugin,
  writing before all checks finish, skipping partial initialization
  and allowing status repair after delivery progressed. In temporary
  copies, the strengthened examples caught each fault, including a
  deferred Action alongside a successful Central upload.
- Replayed the signed 12.9.7 archive locally from npm success alone.
  Both plugins were checked before the first status write, all 138
  advanced Central files matched the archive and a second invocation
  submitted nothing. Repeated the lost Portal response rehearsal
  through the command-line adapters. Neither rehearsal wrote remotely.
- Three Vitest cases timed out at five seconds during a parallel root
  check while I was running a separate build in a temporary copy.
  Reran the root check alone with two Gradle workers and unchanged
  test timeouts. JDK 21 `./gradlew --no-daemon check --max-workers=2 -q`
  passed, including all 199 JavaScript and 14 delivery tests. Workflow
  YAML, Bash syntax and `git diff --check` passed.
- Checked the pending Central variant in the signed archive rehearsal.
  With Action deferred and Mint Logs missing, staging clearance stopped
  before writing a status. Kept this as rehearsal evidence alongside the
  automated tests for missing history and pending Central responses.

**2027-01-01 — Live delivery and consumer verification**

- The [12.9.4 build](https://github.com/robertfmurdock/testmints/actions/runs/53213410319)
  used the mixed 12.9.3 baseline and retained all 107 publications.
  The Mint Logs plugin, its marker and the BOM stayed at 12.9.3.
  The other 104 stayed at 12.9.2. No Central or Portal upload was needed.
- Ran `GITHUB_REPOSITORY=robertfmurdock/testmints RELEASE_VERSION=12.9.4 python3 -B gradle/stable_release.py verify`.
  The read-only check verified the immutable archive digest, 474 signed
  Central payloads and the corresponding Portal implementations and markers.
- Copied the [consumer fixture](../../plugins-test/publication/consumer)
  outside the checkout with an empty Gradle dependency cache and JDK 21.
  Restricted TestMints plugin resolution to the Portal and libraries to
  Central. Updated the fixture expectations to the published versions.
  `verifyActionResolvedClasspaths` applied Action Mint 12.9.2 with BOM
  12.9.3, ran KSP, compiled the generated wrapper and resolved JVM and JS
  classpaths. `verifyMintLogsDependencies` applied Mint Logs 12.9.3 and
  resolved 12.9.2 on JVM and JS test classpaths and the hooks configuration.
- Installed and imported `@continuous-excellence/testmints-js@latest`
  (12.9.1) with a fresh npm cache. Compared with the 12.9.4 release
  tarball. Only the package version and the Work Cards development
  dependency differed in `package.json`.

## Outcome

Verified selective delivery and reuse of a mixed release from public
registries. The Fingerprint 6.0.0 to 6.1.0 metadata change still triggered
a GitHub release with no registry changes. The comparison policy is open
in [ze-great-tools#437](https://github.com/robertfmurdock/ze-great-tools/issues/437).
