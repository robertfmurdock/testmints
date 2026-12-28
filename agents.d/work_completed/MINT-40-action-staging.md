# MINT-40 — Reuse unchanged local Action Mint publications

## Goal

A contributor editing tests can check the same two releases without publishing them again.

## Flow

Run the [MINT-8 fixture](MINT-8-action-mint-dependency-versions.md), repeat, then change a publication input. Consumers must see the changed artifacts.

## Constraints and acceptance evidence

Keep both metadata paths and five clean consumer checks. Exercise invalidation and missing outputs. Isolate mutable state and exclude stale publications. No remote publication.

## Plan

Give staging its own Gradle inputs and outputs. Compare warm checks with [MINT-39](MINT-39-verification-time.md).

## Execution log

- Initial warm stage took 13.48s. Build agent owns root wiring and publication fixture.

- Split staging from consumption. Stage both versions in a synchronized
  private workspace. Track the publication sources, scripts, wrapper and
  Java runtime. Keep the repository as one local JDK-created archive so
  Gradle notices changed or missing contents. Sync the archive and current
  consumer sources before each check to remove stray publications. Both
  metadata traversals and all five consumer invocations still run.
- An independent review challenged a directory output. Gradle can ignore
  additions beneath it, leaving old coordinates resolvable. Keep the single
  archive and unpack into a disposable consumer workspace.
- Ran `./gradlew checkActionMetadata checkActionConsumer :plugins:mint-logs-plugin:functionalTest --profile`
  with no archive. Both publications ran. Added a stray repository file
  and repeated with reused configuration. Staging was up to date, the
  stray file disappeared and both checks ran. A temporary comment in
  standard main forced staging (11.2s), as did restoring it (11.3s).
  Consumer work still took 9–11s on those runs.

## Outcome

Kept local publication reuse. The first creation under load took 24.1s.
A fresh workspace still pays staging cost. The unchanged path removes two
nested Gradle invocations without changing which consumers compile.
