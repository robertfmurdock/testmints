# MINT-31 — Update the JavaScript toolchain with the daily dependency PR

## Goal

A maintainer can review one dependency PR that also updates the Node plugin,
Node and npm. The PR build and release job use the selected versions.

## Flow

1. Run `./gradlew updateDependencies` with an older toolchain.
2. Inspect the combined update and run `:javascript:check` on that checkout.
3. A repeat update leaves the selected versions unchanged.

## Constraints and acceptance evidence

Keep Node on the selected LTS major, npm on its stable major and Kotlin/JS
on its independent toolchain. Check the actual Node and npm processes in a
fresh build, including a nested npm command. Verify a failed lookup cannot
silently select an unsupported release. Rehearse without publishing.

## Plan

Use the root catalog updater for the Gradle plugin. Read each executable's
version from a single tracked file in both Gradle and GitHub Actions. Exercise
the updater in a disposable clone and inspect the resulting diff.

## Execution log

- 2026-12-28 — Started from 93c9a5f1.

- A trial `./gradlew :versionCatalogUpdate` removed a standalone Node version
  from the catalog. Chose [javascript/.node-version](../../javascript/.node-version)
  as a direct input to Gradle and both setup-node steps. The Gradle plugin
  remains in the [root catalog](../../gradle/libs.versions.toml). Read npm
  from [packageManager](../../javascript/package.json). Lazy file providers
  captured a project in nodeSetup's cache entry. Reading these two inputs
  at configuration time restored configuration caching.
- Ran `./gradlew updateDependencies` in a disposable clone with the plugin
  temporarily at 7.0.2. The catalog updater selected 7.1.0, Node advanced
  from 24.16.0 to 24.24.0 and npm from 11.19.1 to 11.21.3. A repeat left
  checksums of the catalog, Node pin, package and lockfile unchanged and
  preserved the Node file timestamp. The workflow scope guard accepted
  all four files. Kept the checkout's original versions.
- Ran the updater against simulated feeds. With 24.9.9 and 24.10.2
  available, it picked 24.10.2 over a prerelease, a non-LTS release and
  a newer major. npm 11.10.1 beat 11.9.9 without selecting 12.x. Older
  feeds preserved both pins. A malformed pin, an unavailable major and
  HTTP 503 each stopped the update.
- The focused `./gradlew :javascript:check` passed 173 tests on the original
  toolchain. Replayed the workflow's npm setup with the updated manifest
  under an isolated prefix and verified Node 24.24.0 and npm 11.21.3.
  In the updated clone, prepended `node --version && npm --version` to
  the check script. Both versions matched inside the Gradle-launched npm
  script and all 173 tests passed again.

- The first root Gradle daemon received a stop command. Repeated
  `./gradlew assemble check -Pversion=12.8.6-SNAPSHOT --no-daemon`.
  It passed with 72 tasks executed, 5 from cache and 962 up-to-date.
  The branch workflow still checks the selected toolchain on Linux.

## Outcome

The single daily update now includes all three JavaScript toolchain pins.
Major runtime changes stay explicit. The local rehearsals exercised version
selection, installation and tests. They did not publish packages or open PRs.
