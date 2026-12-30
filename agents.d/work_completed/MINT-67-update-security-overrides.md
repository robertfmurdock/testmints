# MINT-67 — Refresh security overrides in regular dependency updates

## Goal

Maintainers can keep the temporary overrides from [the remediation log](../../DEPENDABOT_REMEDIATION_LOG.md)
current through the existing daily dependency PR.

## Flow

Run `./gradlew updateDependencies` from the root. Review catalog changes,
Kotlin/JS test runner versions and both regenerated locks in the same PR.
Normal builds continue using checked-in selections.

## Constraints and acceptance evidence

Preserve the scopes of the Node plugin, ktlint, Swift Export and signing rules.
Keep Guava on JRE, Jackson on 2.x, compatible majors and stable releases.
Avoid downgrades, unrelated changes and new dependencies for consumers.
Exercise upgrades from older pins in a disposable checkout. Inspect resolved
graphs and locks, check the workflow file allowlist and rerun for stability.
Run the focused checks and the full composite check. Local runs cannot prove
that GitHub creates or merges the PR.

## Plan

1. Use existing Gradle catalogs for Jackson, Guava, LZ4 and OpenTelemetry.
   Share the Bouncy Castle selection with the publishing helper.
2. Refresh all five Kotlin/JS Yarn resolution floors through the regular
   npm updater before the existing lock regeneration.
3. Verify the combined flow, review the diffs and update cleanup guidance.

## Execution log

- 2026-12-30 — Started from 41003767. The updater refreshes catalogs and
  JavaScript dependencies before configuring Kotlin again for Yarn.
- Ran the old updater in an isolated clone. Only the Work Cards npm package
  and its lock changed. All five Yarn floors and the Maven overrides stayed put.
- Split the work between the Gradle catalog and npm updater contributors.
  Reviewed both paths together. The resolution file belongs alongside the
  convention catalog so the staged publication fixture copies it. Added that
  file to the workflow allowlist and Mint Logs functional test inputs.
- In a separate clone, seeded earlier versions and ran the root updater.
  Bouncy Castle moved from 1.86 to 1.87, Guava from 33.3.1-jre to 33.8.0-jre,
  Jackson from 2.18.11 to 2.23.1, LZ4 from 1.16.0 to 1.17.1 and OpenTelemetry
  from 1.66.0 to 1.69.1. Checked the Node plugin, both ktlint and Swift
  Export paths and Kotlin publishing helper reports against the new selections.
- Verified that both root package manifests and locks used serialize-javascript
  7.1.7, diff 8.0.4, glob 14.0.9, js-yaml 4.3.3 and minimatch 11.0.31.
  For example, the minimatch floor rose from 11.0.25 to 11.0.31 even though
  both locks already selected 11.0.31. Checking the generated ranges caught
  a distinction the resolved package version alone could miss.
  Tested the workflow exclusions against the resulting paths and confirmed
  they still reject a change to the convention build script.
- The npm contributor checked that 11.0.31 wins over 11.1.1-beta.2,
  11.0.32-rc.1 and 12.0.0 when the floor is 11.0.25, and that a newer
  current floor of 11.0.40 stays put. npm run check passed with browser access.
- Independent review found a possible downgrade. The Gradle contributor
  reproduced it by excluding the current releases. Guava fell from
  33.8.0-jre to 33.7.2-jre and Jackson from 2.23.1 to 2.23.0. After adding
  a numeric lower bound, the same trial kept both versions and advanced the
  other three. Removing the exclusions allowed both older seeds to advance.
- The reviewer found the flow easy to read and asked for a concrete lock
  example. Added the minimatch comparison above. Verification used disposable
  updater runs against live registries. No maintained test suite changed.

- Reseeded the integrated change with the final guard and ran
  `./gradlew updateDependencies` twice. Both runs succeeded and file digests
  matched across the checkout. With the refreshed versions, ran
  `:libraries:standard:lintKotlin`, `:libraries:standard:jsNodeTest`,
  `:plugins-test:mint-action-test:jsNodeTest` and `:javascript:check`.
  Both Kotlin/JS test tasks executed and all 199 JavaScript tests passed.
- The final JDK 21 `./gradlew check -q --no-daemon dashboardTestSummary`
  passed with 1,262 passing tests and no skips or failures, including reused
  results. Verified relative links and ran `git diff --check`.

## Outcome

The regular updater now refreshes the Maven overrides and Kotlin/JS floors
in the same dependency PR. Kept the working tree on the previously verified
versions so actual dependency upgrades stay in that workflow. The GitHub
workflow itself has not run against this local change.
