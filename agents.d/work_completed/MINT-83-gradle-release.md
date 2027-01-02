# MINT-83 — Let Gradle drive the build and release job

## Goal

A maintainer can follow an ordinary push from version selection through
verification and delivery by reading a few root Gradle task requests.
Reduce the steps and branches in [Build Linux](../../.github/workflows/main.yml).
Keep runner setup, credentials, concurrency and reporting in Actions.
Let Gradle own the decisions and ordering across the existing builds.

## Flow

1. On a push, Gradle compares the release inputs and calculates the version.
   A failed or ambiguous comparison stops before tagging.
2. Gradle assembles and checks what consumers will receive. A snapshot
   stays on the snapshot path. For a stable master release, Gradle verifies
   the plan, publishes the approved GitHub assets and distributes only
   changed packages. The log identifies retained and delivered versions.
3. If delivery stops after GitHub publication, an operator can tell what
   shipped, what can safely resume and what needs investigation. Start
   with Tools' recovery behavior. Keep a TestMints-specific control only
   for a demonstrated gap.

## Constraints and acceptance evidence

- Compare the before and after job definitions, including executed steps
  for branch, master snapshot and stable pushes, conditions, shell logic
  and Gradle invocations. Show which work disappeared. Combining shell
  blocks or wrapping the existing coordinator in an Exec task is insufficient.
- Preserve signing, consumer checks, tag and digest verification, selective
  deployment and serialization of registry writes. Replay the real
  [12.9.3 and 12.9.4 Maven records](../work_completed/MINT-81-coordinated-publication.md)
  and the [12.9.4 npm skip](../work_completed/MINT-82-npm-delivery.md).
  Check a changed candidate too. A failed check must prevent promotion.
- Rehearse interrupted delivery with local destinations. Show that deferred
  work can resume, an accepted upload with a lost response is not repeated,
  and pending review or conflicting bytes stop unsafe retries. Keep an
  authorized recovery route for any case that needs a writer.
- Run the affected suites and root check. Inspect the task graphs and
  exercise the decisions with writes blocked independently of Gradle.
  Reserve live publication and provenance checks for an authorized release.

## Plan

1. Trace the [root tasks](../../build.gradle.kts), [stable release driver](https://github.com/robertfmurdock/testmints/blob/f75b4735e9c7877124aa38e706e44a0cebe69e92/gradle/stable_release.py)
   and [delivery code](../../convention-plugins/src/main/kotlin/com/zegreatrob/testmints/plugins/Delivery.kt).
   Compare the six [recovery choices](../context/GRADLE.md#recover-a-published-release)
   with [Tools' Gradle tasks](https://github.com/robertfmurdock/ze-great-tools/blob/1c9a6a97fc350838d0ff6b8c12b2f3ed435e930d/build.gradle.kts)
   and its [release playbook](https://github.com/robertfmurdock/ze-great-tools/blob/1c9a6a97fc350838d0ff6b8c12b2f3ed435e930d/agents.d/context/GITHUB_ACTIONS_PLAYBOOK.md).
   Distinguish published APIs from Tools' own build logic.
2. Prefer supported Tools tasks. Try the checkRelease and releaseAndDistribute
   pattern. Keep separate requests where a plan must exist before Gradle
   configures a build. Identify the exact missing capability and discuss
   significant upstream choices with RoB before adding a workaround.
3. Switch the ordinary job to the simpler path. Remove superseded scripts,
   launchers, inputs and duplicate evidence collection. Check who consumes
   each artifact and coordinate runner diagnostics with [MINT-78](../work/MINT-78-linux-runner.md).
   Update operator instructions and verify the remaining recovery paths.

## Execution log

- At f75b4735 the main job defines 18 steps, 14 with conditions. Stable
  delivery still crosses shell, Python, Gradle and a standalone JVM entry
  point after [MINT-80](../work_completed/MINT-80-fingerprint-release-decision.md),
  MINT-81 and MINT-82. Tools has Gradle recovery tasks but no equivalent
  recovery dispatch. Start by tracing an interruption after GitHub promotion.

- 2027-01-01 — Compared Tools at 1c9a6a97 with the installed Fingerprint
  6.2.0, Tagger 6.0.0 and npm 6.2.1 sources. Tools' lifecycle tasks,
  per-channel staging and catch-up belong to its own builds. Its published
  archive, PublishedDelivery and npm APIs already handle the selection
  and reconciliation here. Kept the serialized dispatch for the six
  operations in the [recovery table](../context/GRADLE.md#recover-a-published-release).
  Tools documents manual status writes for Portal. TestMints checks public
  bytes first. Interrupted setup also needs a way to establish missing
  deferred statuses after the operator checks for pending review.
- Tried `:releaseAndDistribute`. The real planned graph failed on missing
  `fingerprint.selectiveInputs::libraries`. Fingerprint's participateInStaging
  exposes strict inputs for explicit release or tag requests. Kept `:release`
  and its strict checks, with distribution gated by GitHub publication.
  No upstream change or substitute input validation needed. Planning and
  staging each require a separate request. Portal still configures its
  publisher per approved plugin with the exact recovered repository.
- Parsed both workflows and checked Bash syntax. Steps went from 18 to 17,
  conditional steps from 14 to 12. Successful push paths below count the
  driver’s Gradle calls too. Exclude unchanged nested fixture builds and
  one submission per due plugin.

  | Push | Executed steps | Gradle requests |
  | --- | --- | --- |
  | Branch snapshot | 15 → 13 | 7 → 6 |
  | Master snapshot | 17 → 15 | 7 → 6 |
  | Master stable | 17 → 16 | 14 → 8 |

  The stable path previously hid eight calls in Python. Dropped the separate
  Tagger request, two repeated previousVersion calls, separate baseline
  fetch, pause query and JVM packaging. Reused the pinned npm installation.
  Rechecked the pinned import's second parent and identical trees before
  keeping just its ancestry check. Kept dashboard ci-evidence, Testspace
  and MINT-78's monitor and worker limit. JavaScript's summary and convention
  plugin reports already travel in test-output. Found no separate consumer
  for javascript-ci-evidence in the repository or dashboard board definitions.
- The local decision probe substituted only the comparison output and ran
  Tagger. Unchanged added FORCED, changed did not. Missing and duplicate
  decisions failed before export. Planning against a copy of 12.9.4 with
  local GitHub responses rejected missing Portal history. With the status
  restored the graph planned successfully. These responses exercise the
  guard, without asserting current hosted state.
- Replayed the 12.9.3 and 12.9.4 archives and the saved processor candidate
  through recoverApprovedRelease. Both releases yielded 104 coordinates
  from 12.9.2 and three from 12.9.3. The changed candidate yielded 100,
  two and five respectively. Each recovered 948 files and rejected a wrong
  digest. Tools compared the real 12.9.4 tarball equal to 12.9.1 and saw
  runtime and export changes. A loopback registry accepted one submission
  despite a lost response and refused conflicts and uncleared absence.

- Ran the final comparison, stable check, snapshot release, stable release
  and six recovery dry runs in an isolated checkout with local GitHub
  responses. The stable check selected the tarball, metadata, consumer
  and selection checks. The snapshot graph had no npm or Maven archive
  writer. Both historical ZIPs ran through `:recoverRelease` with completed
  history. The npm preflight selected the original SHA. A nested Portal
  dry run selected only the requested plugin. No live writers ran.
- Replayed baseline fetching with local read-only GitHub and registry
  fixtures. The 12.9.4 record selected comparison 12.9.2. An initial
  mixed workspace plan selected 13 Mint Logs related coordinates. The
  isolated checkout retained all 107. Staging verified 474 signed payloads
  and corresponding Portal files. Its exported SHA-256 matched the ZIP.
  Use the clean result. The mixed run shared outputs with verification.
- The TestKit suite exercises the production GitHub dependencies under
  `--continue`. Release and GitHub failures block writers. Temporarily
  making Maven require a successful publish in the isolated copy removed
  distributeMaven from the expected failed-npm history and failed the test.
  Restored the copy. Fresh review prompted a more precise success name and
  a second Sonatype variant. The npm failure case checks invocation order.
  Local delivery tests separately check the actual files, deferred
  resumption, pending review, lost responses and conflicting signatures.
- JDK 21 focused convention checks and distribution history passed.
  The JavaScript check ran npm lint, typecheck and 203 tests. A sandboxed
  npm cache write and nested Kotlin/Native lock required retries. I
  overlapped checks in one checkout and got a missing functional test
  result and duplicate native library paths. Rebuilt the publication
  fixture with a writable KONAN_DATA_DIR and returned to the default
  native installation for a single root run.

## Outcome

The JDK 21 root `./gradlew check -q --console=plain --max-workers=2
--no-configuration-cache --no-daemon` passed with the verified fixture.
The aggregate reported 1,282 passes with no skips, including reused
results. The release path now uses Gradle through delivery. Recovery
shares the same archive checks and serialized Actions job. Live tagging,
registry writes and npm provenance await an authorized hosted release.
MINT-78 still needs hosted resource samples.
