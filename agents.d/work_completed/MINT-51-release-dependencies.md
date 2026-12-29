# MINT-51 — Require a published release before registry writes

## Goal

Maintainers can follow the dependency from each publisher to the verified
release, and catch a regression without credentials or registry access.

## Flow

Run a miniature release with local writers. Fail creation or publication
and check that even with --continue no registry writer executes.

## Constraints and acceptance evidence

Keep the snapshot, quota pause and npm recovery paths independent. Use
offline TestKit fixtures with no publishing plugins or real endpoints.
Compare task selection with the real build using dry runs only.

## Plan

Audit the Gradle scripts, replace the optional parent extension and exercise
the production wiring from a composite fixture.

## Execution log

- Follow-up to [MINT-50](../work_completed/MINT-50-gradle-release.md).
  The previous release task added a Gradle extension while being configured.
  A missing extension was indistinguishable from standalone recovery.
- Exposed the verified tarball as a verification variant of the root build.
  Its producer is GitHub publication. Stable registry writers depend on
  that variant, including the Maven and plugin writers in child projects.
  GitHub creation itself requires a successful release because Tagger runs
  finalizers after failure.
- Resolving the variant can schedule tagging. Require an explicit stable
  `release` or `tag` request and check the Actions branch before tagging.
  Keep [npm recovery](../../javascript/docs/publishing.md#retry-npm-delivery)
  separate from the automatic distribution task.
- The Gradle audit also found eager provider reads and task dependencies
  standing in for file inputs. Pass report configurations through providers
  and wire manifest generation and packing to the compiled JavaScript.
- An attempt to map the quota ValueSource directly into task dependencies
  silently dropped Maven publishing. A dry run in an isolated copy with
  the resume date moved into the past exposed this. Restored the explicit
  configuration-time decision so Gradle can build the correct graph.
- Ran `:convention-plugins:test --tests '*ReleaseDistributionTest'` offline.
  Three TestKit scenarios exercise the production wiring with local writers
  and a simulated Tagger. They assert exact history through success, release
  failure and GitHub publication failure. Review identified a gap in the
  initial root-only fixture. Moved uploads to a child project and restricted
  the convention to the root in a disposable copy. All three tests then
  failed on early writes. A second review prompted explicit coverage of
  staging close and release tasks.
- Compared actual task lists with `--offline --dry-run` using 12.8.9 and
  12.8.9-SNAPSHOT. During the pause a stable release selected npm verification
  and automatic distribution alone among the registry channels. After the
  simulated pause it included 107 Sonatype upload tasks and two plugin
  publishers as well. Snapshot selected Maven without npm or the portal.
  Recovery selected only the retry path. No live release ran.
- The JavaScript check passed all 184 tests. The first full check failed
  compiling RunsTest while the mint-logs functional tests also built the
  plugin. The missing classes were present afterwards. Running
  `:plugins:mint-logs-plugin:test` separately compiled the tests successfully
  and reused their up-to-date results. No source change was needed.
  The cause remains unconfirmed. The full offline `check -q --console=plain`
  rerun reported 1,247 passing tests including reused results.

## Outcome

Stable distribution now requires a published release through an explicit
Gradle dependency. The three regression tests check writer ordering and
failure handling offline. Real registry acceptance remains a release-time
check. The task name patterns in the consumer convention should be checked
when upgrading publishing plugins.
