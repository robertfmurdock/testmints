# MINT-65 — Assess the December 30 Dependabot alerts

## Goal

Help maintainers decide which open alerts can be addressed in this repository.

## Flow

Trace each alert from GitHub's default branch dependency graph to the owning
tool and try replacements on representative tasks.

## Constraints and acceptance evidence

This is an assessment. Local resolution and task success establish feasibility.
Only a fresh GitHub scan after merging can confirm closure.

## Plan

Compare the open alerts and GitHub SBOM with Gradle reports and both Yarn locks.

## Execution log

- 2026-12-30 — Local HEAD and master matched at 6b7d2a9. Queried the
  Dependabot alerts and dependency-graph/sbom endpoints with gh api.
- Used a temporary Gradle init script with build and configuration caches
  disabled. Scoped Jackson resolution to the javascript buildscript classpath
  and the other Maven changes to ktlint. Verified :javascript:buildEnvironment
  and :libraries:standard:dependencies --configuration ktlint. Both
  :libraries:standard:lintKotlin and :javascript:check passed.
- Both Kotlin/JS locks contain minimatch 11.0.11. npm confirmed 11.0.25
  supports Node 20 or >=22. Did not change the locks or exercise that upgrade.

## Outcome

All 27 have candidate fixes in build or test tooling. No changes applied to
the build or to GitHub alerts.

- #104–117 — Gradle Node plugin 7.1.0 pulls Jackson 2.14.2. The trial aligned
  jackson-core, jackson-databind and jackson-annotations on 2.18.11.
- #95–103, #50 and #78 — Kotlin analysis dependencies in ktlint. Substituted
  at.yawk.lz4:lz4-java 1.17.1 for org.lz4:lz4-java 1.7.1 and selected Guava
  33.7.2-jre and OpenTelemetry API and context 1.67.0. The existing Swift
  Export rule covers a separate configuration.
- #118–119 — Raise the Mocha minimatch resolution floor to 11.0.25,
  regenerate both locks with kotlinUpgradeYarnLock and run Kotlin/JS tests.

For implementation, check the full build and submitted graph against the
[previous remediation](../../DEPENDABOT_REMEDIATION_LOG.md).
