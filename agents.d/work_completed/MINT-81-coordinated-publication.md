# MINT-81 — Use Fingerprint to plan, archive and recover mixed Maven releases

## Goal

Keep one release plan across libraries and plugins. Let Fingerprint own
GitHub evidence and the archive format so TestMints can retire duplicate
code while retaining control of signing, registry checks and uploads.

## Flow

Recover the last approved `publications.zip` in a fresh checkout. Pin the
previous tag and commit, plan both builds, stage signed advances and carry
retained bytes forward. Keep the baseline through tagging. After an
interruption, recover from the published archive and finish only outstanding
work.

## Constraints and acceptance evidence

- Read both [12.9.3](https://github.com/robertfmurdock/testmints/releases/tag/12.9.3)
  and [12.9.4](https://github.com/robertfmurdock/testmints/releases/tag/12.9.4).
  Each must recover 104 coordinates from 12.9.2, three from 12.9.3 and
  474 payload/signature pairs. Verify an all-retained successor and a
  processor change through the JVM target, plugin, marker and BOM.
- Preserve trusted-key verification, live Central and Portal reconciliation,
  npm ordering, quota pauses and manual recovery. A moved tag, changed
  checkout, substituted bytes or incomplete history must block approval.
  A lost response must never authorize another upload. A second completed
  replay must write nothing.
- Keep ordinary checks independent of hosted history and credentials.
  Use disposable keys and local writers for interruptions. Use read-only
  access for published evidence. Never publish to obtain verification.

## Plan

1. Use Fingerprint 6.2 or later across all participating builds. Follow
   [coordinated GitHub planning](https://github.com/robertfmurdock/ze-great-tools/blob/6.2.0/tools/fingerprint-plugin/README.md#plan-with-github-evidence)
   with `libraries` and `plugins`. Keep JavaScript in aggregate comparison.
   Supply the reviewed 12.9.2 manifest digest for pre-archive origins.
   Never bootstrap over a missing release.
2. Adjust [the release driver](https://github.com/robertfmurdock/testmints/blob/f75b4735e9c7877124aa38e706e44a0cebe69e92/gradle/stable_release.py) so the
   restored baseline outlives staging. Check the typed planner inputs used
   by `checkPublicationSelection` in [the root build](../../build.gradle.kts)
   outside planning. Let coordinated staging write the ZIP once.
3. Use [archive recovery](https://github.com/robertfmurdock/ze-great-tools/blob/6.2.0/tools/fingerprint-plugin/README.md#recover-a-coordinated-release)
   and `requiredPublications` with `PublishedDelivery`. Remove superseded
   parts of [the Python archive code](../../gradle/publication_release.py)
   and [Kotlin reader](../../convention-plugins/src/main/kotlin/com/zegreatrob/testmints/plugins/Delivery.kt).
   Keep release-owner checks and status writes explicit.
4. Run selection, delivery, metadata and clean consumer checks, then the
   root check. Rehearse recovery and update the [runbook](../context/GRADLE.md#automatic-stable-releases).

## Execution log

- [MINT-75](../work_completed/MINT-75-selective-libraries.md#outcome)
  established the live baseline. [Tools #438](https://github.com/robertfmurdock/ze-great-tools/issues/438)
  reports successful archive reads. [Tools #439](https://github.com/robertfmurdock/ze-great-tools/issues/439)
  describes the two-build API. Neither required merging our builds.

- Tools 6.2.0 writes the sole hosted archive from the coordinated plan. The
  reviewed 12.9.2 manifest digest pins the pre-archive origin. A current
  baseline must have an immutable ZIP. The Python release driver retains
  the baseline directory through Tagger, with the previous tag and peeled
  commit supplied to each coordinated invocation. Tools includes the pinned
  evidence, Git revision and production files in the staging receipt and
  rechecks the previous evidence before Tagger and the tag after it.
- The standalone production recovery helper accepted the GitHub asset
  digests of both the 12.9.3 and 12.9.4 ZIPs. Each yielded 104 coordinates
  from 12.9.2, three from 12.9.3 and 474 payload/signature pairs. Substituting
  the expected digest rejected each ZIP before extraction. This validates
  archive integrity and completeness. Trusted signatures and registry state
  still need the existing inventory checks. The rehearsal found that
  Fingerprint needs Gradle's Groovy runtime and JSON parser to read archived
  Maven module metadata. Both are now included in the standalone runner.
- An isolated run of `./gradlew -p convention-plugins test --tests
  '*DeliveryTest' prepareDelivery` passed. The local writer fixtures use
  in-memory published modules for delivery scenarios and call the actual
  production recovery helper for the incorrect approval case. The ordinary
  tests need no hosted release or credentials.
- A read-only coordinated plan at comparison version 12.9.2, with 12.9.4
  pinned as the prior release and 12.9.5 as the candidate, retained all
  107 coordinates. This exercised authenticated origin evidence and live
  GitHub delivery history for both builds. Processor changes and staging
  are separate rehearsals.

- Fresh reader review of the revised delivery suite scored 9/10 for
  readability and 9/10 for teaching. The first reader found that calling
  Tools directly did not exercise TestMints' approval boundary, so the
  revised example goes through the same helper as the production runner.
  A later reader noted that dropping a recovered module would survive the
  ordinary suite. The separate rehearsal asserts exact origin counts and
  948 files through the production helper on each published archive and the
  all-retained successor.
- The all-retained stage verified trusted signatures for all 474 payloads
  and checked corresponding Portal files. It copied all 948 repository
  entries byte for byte into the local 12.9.5 ZIP. The ordinary delivery
  tests exercised an accepted Central upload with a lost response, a
  conflicting signature, an interrupted Portal attempt and completed
  replay without extra submissions.

- A processor source change advanced only the JVM processor, its
  multiplatform coordinate, the ActionMint plugin and marker, and the BOM.
  Local staging used a disposable signing key and verified its signatures
  alongside the trusted retained files. The staged ZIP recovered 100
  coordinates from 12.9.2, two from 12.9.3 and five from candidate 12.9.5.
  A clean consumer resolved the retained dependencies and the new processor
  and compiled its generated JVM API from the archive's Maven repository.
- Tagger's dry-run graph accepted the staged checkout. Editing the source
  after staging blocked the graph as stale. A wrong peeled commit blocked
  planning, and a local GitHub fixture that omitted delivery statuses
  blocked the plan on missing Central evidence. A failed signing run,
  untrusted signature and substituted Portal marker each blocked staging.
  The latter two checks began from a successful stage and confirmed its
  approval receipt was revoked even though the old ZIP remained on disk.

- Integrated `checkPublicationSelection`, `checkPluginMetadata` and
  `checkPluginConsumer` passed. On this Mac the initial full check hit
  the Kotlin/Native lock in the nested `stagePluginPublication` build.
  Running that task with a writable `KONAN_DATA_DIR` built the fixture.
  The full JDK 21 `check --no-daemon --no-build-cache --max-workers=4`
  then passed in the same clean checkout. It reused the fixture and the
  successful test outputs, including 199 JavaScript tests and the 14
  delivery examples. Plugin selection, metadata and the clean consumer
  checks ran on the integrated build.

## Outcome

Tools owns coordinated Maven planning, archive creation and delivery
archive recovery. TestMints retains signer trust, registry checks and
upload authorization. The historical archive, retained stage, signed
processor stage, clean consumer and interruption rehearsals passed
locally. Tag creation, public registry uploads and live delivery through
the new path require a future authorized release.
