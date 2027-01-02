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
2. Adjust [the release driver](../../gradle/stable_release.py) so the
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

## Outcome

Pending.
