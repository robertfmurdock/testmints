# MINT-66 — Update vulnerable build and test dependencies

## Goal

Address the 27 alerts from [MINT-65](MINT-65-dependabot-triage.md) while keeping consumer dependencies unchanged.

## Flow

Maintainers run the normal build with patched lint, Node plugin and Mocha dependencies.

## Constraints and acceptance evidence

Check selected versions, Kotlin/JS tests, JavaScript checks and the composite build.
GitHub can confirm closure only after indexing the updated default branch.

## Plan

Scope overrides to the affected tools, regenerate Yarn locks, verify and record removal criteria.

## Execution log

- 2026-12-30 — Resumed from the MINT-65 trial. Swift Export still needs its own OpenTelemetry fix.

- The first lock refresh fixed Mocha but retained minimatch 11.0.11 under
  glob. Even a Mocha-scoped wildcard left it behind. Using `**/minimatch`
  in the Kotlin Yarn roots and rerunning kotlinUpgradeYarnLock produced
  only 11.0.31 in both locks. Kotlin still uses Mocha 11.8.0.
- The libraries root has no jsNodeTest task. Ran :libraries:standard:jsNodeTest
  and :plugins-test:mint-action-test:jsNodeTest with :javascript:check.
  A sandboxed daemon could not write npm's cache. A fresh daemon with
  cache access passed all three tasks, including 199 JavaScript tests.
- Generated a local GitHub dependency snapshot with the Gradle graph plugin
  1.5.0 and dependency reports across the composite. The plugin observes
  resolution without a dedicated outputDependencyGraph task. Listing each
  build explicitly avoided a cycle from the root including itself.
  Confirmed the versions in the [remediation log](../../DEPENDABOT_REMEDIATION_LOG.md).
  The broad reports also showed unresolved JUnit metadata in two configurations
  outside the affected paths.
- The first full check failed to resolve MintResult in Mint Logs tests.
  Recompiled :plugins:mint-logs-plugin:compileTestKotlin with
  -Pkotlin.incremental=false --no-build-cache and no source changes.
  The normal JDK 21 check dashboardTestSummary rerun passed. The aggregate
  reported 1,262 passed with no skips or failures, including reused results.

## Outcome

The local graph and both locks exclude all versions flagged in MINT-65.
No consumer dependency declarations changed. Confirm closure after GitHub
indexes the updated default branch and its Gradle dependency submission.
