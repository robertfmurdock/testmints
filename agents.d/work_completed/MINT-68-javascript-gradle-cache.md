# MINT-68 — Reuse TestMints JS work through Gradle

## Goal

Developers and CI can repeat the root build or restore missing JavaScript
outputs without paying for unchanged compilation, verification and packaging.

## Flow

1. Run the JavaScript build and checks through the root wrapper.
2. Repeat with unchanged inputs, then remove outputs and repeat again.
3. Change a relevant input and see the affected work run again.

## Constraints and acceptance evidence

Inspect Gradle task outcomes and restored artifacts, including the JUnit and
dashboard reports. Check run metadata separately from test results. Keep
installation, release verification and publication side effects safe.

## Plan

1. Identify work Gradle repeats and model its inputs and outputs.
2. Exercise warm builds, cache restores, invalidation and the root check.

## Execution log

- The root already enables both Gradle caches. A baseline run with
  `:javascript:check :javascript:packageManifest --info` showed caching
  disabled for compilation, checks and the manifest. Chromium and the
  summary ran unconditionally when reports were available.

- Tracked relative package inputs, tool versions and platform. Moved
  Chromium setup into the Gradle-only npm script so a hit skips it.
  Kept npm installation local and left release verification and delivery
  uncached. The summary finalizer tracks GitHub metadata separately.
- The first sandboxed Chromium install stalled. Stopped it and verified
  with browser cache access on JDK 21. Captured the report file locally
  for the finalizer predicate to avoid capturing the Gradle script.
- Both npm run check and the Gradle check executed 199 passing tests.
  Repeated `:javascript:check :javascript:packageManifest :javascript:packRelease
  -Pversion=12.9.0` in 456 ms with all JavaScript tasks up to date.
  Moved dist, reports, manifest and release aside. All four producers
  restored FROM-CACHE in 528 ms with configuration cache reuse. Compared
  dist, XML, manifest and tarball byte for byte. The summary showed the
  new run ID 68, attempt 2 and probe SHA with all 199 passes.
- Switching to 12.9.1 repacked without repeating compilation or tests.
  Restored the original local release directory. A temporary malformed
  test failed lint while build and manifest stayed up to date. No stale
  summary survived. Removing the file restored cached reports.
- Ran `./gradlew check -q --console=plain` successfully and rechecked
  the local summary. No incoming card links. Verified local reuse only.
  Raw Vitest reports retain the original execution paths and timings.

## Outcome

Gradle skips unchanged JavaScript work and restores missing build, test
and package outputs. CI can reuse test results while reporting the current
run and commit.
