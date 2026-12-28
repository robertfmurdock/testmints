# MINT-42 — Keep library test edits out of the logging plugin fixture

## Goal

A contributor changing only a library test gets feedback without repeating unrelated plugin builds.

## Flow

Change a library test and check the logging plugin. Change a production input and verify that the plugin fixtures run again.

## Constraints and acceptance evidence

Preserve the real Gradle consumers. Verify both sides of invalidation against the actual task, including a library main source.

## Plan

Review the included builds, narrow fixture inputs and measure with [MINT-39](MINT-39-verification-time.md).

## Execution log

- A standard common test rename executed the functional suite. Libraries agent owns the logging plugin build script.
- The six TestKit consumers write their own tests and include the plugins and
  libraries builds. Both use convention-plugins. They consume production
  artifacts from those builds. Exclude their `src/test` and `src/*Test`
  trees from the additional fixture inputs while retaining production sources,
  build scripts, catalogs, Gradle properties and Kotlin JS locks. Gradle's
  functional test suite still tracks its own compiled tests and classpath.
- Verify a test-only edit leaves `:plugins:mint-logs-plugin:functionalTest`
  up to date and a new edit under `libraries/standard/src/commonMain`
  causes all six fixture cases to execute. Use the same release version.
- The baseline task occupied 108.0, 102.7 and 114.8 seconds on the
  three test edits. With the exclusions it stayed up to date on each
  edit. Changing a comment in standard main forced all six functional
  cases to run. Restoring main recovered the original reports from cache.

## Outcome

Kept the narrower file trees. The host still executes the changed library
tests on each supported runtime. Production and build inputs remain tracked.
