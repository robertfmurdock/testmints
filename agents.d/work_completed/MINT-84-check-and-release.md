# MINT-84 — Make check and release the build contract

## Goal

A maintainer reads [Build](../../.github/workflows/main.yml) and sees
`./gradlew check` for verification and `./gradlew release` for publication
or recovery. Neither path needs Python.

## Flow

1. Verify locally and on pushes with the same check graph.
2. Let release handle snapshots, signed selective publication and manual
   recovery. Keep credentials, runner setup and serialization in Actions.

## Constraints and acceptance evidence

Keep the worker limit and all consumer, archive, signature, delivery
history and retry checks. Block external writes during rehearsals.
Keep failed checks from promoting a release. Discuss exceptions to the
two commands before introducing one.

## Plan

1. Move the metadata, inventory, release and history checks into Kotlin.
2. Separate verification from publication inputs. Keep one release entry.
3. Rehearse decisions, staging and recovery with local fixtures, run
   verification and update operator guidance.

## Execution log

- 2027-01-02 — Found five tracked Python files after MINT-83. Fingerprint
  6.2.0 requires explicit, separate plan and stage requests and checks the
  resulting receipt before the tagging graph starts.

- Moved baseline preparation to version calculation and the two required
  Maven requests to fingerprinting before the build. The new ordering
  exposes the coordinated GitHub settings to check. The selection fixture
  now consumes producer manifests directly, since the coordinated planner
  task is only typed on explicit plan or stage requests.
- Moved validation, baseline reads, status history and external adapters
  into Kotlin. Removed the five Python files. The manual release graph
  omits Tagger. npm preparation passes the commit as an input to Node
  because Node finalizes the environment before task actions.
- Rehearsed the 12.9.4 → 12.9.5 plan from a clean copy with recorded
  GitHub and registry responses. All 107 coordinates retained, staging
  verified 474 signed files and the stable release dry run accepted the
  receipt. Also checked the decision and snapshot graphs. Recovery verified
  signed files, skipped completed Maven deliveries and refused a completed
  npm retry before upload. External writes were blocked.
- Fresh readers identified missing distinctions between omitted and empty
  pages, deferred and pending states, and marker and implementation
  coordinates. Temporary faults in isolated copies failed the revised
  tests. Kept the marker and implementation at the same release version
  because Fingerprint requires this in approved archives.

- Follow-up on the task hierarchy. Added `determineReleaseVersion`
  with a separate `preparePublicationBaseline` dependency after Tagger.
  An unchanged decision selected a snapshot and skipped baseline reads.
  A simulated stable candidate ran the baseline check with recorded
  responses. `planPublication` invoked the real Fingerprint plan and stage
  requests sequentially. The resulting approval passed the release graph
  dry run. The workflow still looks up the previous tag before configuring
  the decision build.

## Outcome

Build runs check with the one-worker limit. Release handles pushes and
manual recovery. The fingerprinting phase owns the two separate stable
Maven requests. No Python remains in the build.

The JDK 21 check with one worker, version 12.9.5 and the coordinated
12.9.4 inputs passed with 1,288 tests reported, including 203 JavaScript
tests. Core, Vitest and Playwright consumer checks passed. A nested build
first failed to lock the default Kotlin/Native cache. Rebuilt the plugin
fixture with a writable KONAN_DATA_DIR and reran check successfully.
The default check dry run stored a configuration cache entry. Parsed the
workflow YAML and checked its shell scripts. Hosted CI, signing advancing
coordinates and live publication remain untested.
