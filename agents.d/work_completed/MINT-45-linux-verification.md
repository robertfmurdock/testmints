# MINT-45 — Coordinate a review of Linux verification after MINT-39

## Goal

Shorten the wait for a trustworthy Linux build. Decide which additional changes earn their cost after [the local review](MINT-39-verification-time.md#outcome).

## Flow

Follow a push through the [workflow](../../.github/workflows/main.yml). Compare versioned assembly and verification with recent runs, identify the last work to finish and check the evidence a release owner receives.

## Constraints and acceptance evidence

Separate build, preparation and publication. Distinguish a fresh runner from a cache miss. Check task outcomes, test counts, skipped targets and failures. Use timestamps as bounds when work overlaps. A single green run establishes compatibility, not a speedup. Never trigger a release solely to time it.

## Plan

1. Record the new run, revision, cache evidence and remaining uncertainty.
2. Assign independent reviews of expensive consumer builds and repeated runner work. Link their cards here. Rank proposals by actual wait, design quality, risk and effort.
3. Pilot justified changes, challenge the remaining opportunities and verify the combined result. Record what would reopen rejected ideas.

## Execution log

- 2026-12-28 — Earlier Linux Build steps ranged from 126 to 429 seconds. Start with the first push containing MINT-39.

- Delegate [logging consumers](MINT-46-logging-consumers.md) and [reporting boundaries](MINT-47-reporting-boundaries.md) independently.
- Pushed `05c77439` with `4204340b` to master. GitHub accepted the
  direct push before the required Build Linux status and started
  [run 52373564561](https://github.com/robertfmurdock/testmints/actions/runs/52373564561).
- Compared the last included-build checks in four successful workflow
  logs. The two runs with cached functional results ended with different
  work. [Plugin consumers](https://github.com/robertfmurdock/testmints/actions/runs/52340369683)
  finished last at 126s and [JavaScript](https://github.com/robertfmurdock/testmints/actions/runs/52335833857)
  at 130s. When logging actually executed, plugin verification finished
  [125 seconds](https://github.com/robertfmurdock/testmints/actions/runs/52330096325)
  and [201 seconds](https://github.com/robertfmurdock/testmints/actions/runs/52367567708)
  after the last other included check. These gaps include any scheduling
  delay. The separate release step varied from seconds to over ten minutes.
- Prioritize the first TestKit build. Preserve all six consumer contracts
  from MINT-46 and try [dependency reuse](MINT-48-testkit-dependencies.md).
  MINT-47 improves focused feedback even when another suite finishes last.
- [Build Linux](https://github.com/robertfmurdock/testmints/actions/runs/52373564561/job/161995708767)
  succeeded. Versioned assembly and verification took 352s, after a
  separate 46s fingerprint check. Release took 730s. Post Setup Gradle
  took 26s. The stable npm candidate and delivery were skipped. Both
  summary artifacts identified the pushed SHA. Linux counted 1,029
  passes including 177 JavaScript cases, zero failed or skipped.
- Confirmed the logging suite executed. The last other included check
  finished at 20:01:00 UTC, logging at 20:04:21. Its six cases took
  251s overall with 156s in the first browser example. The XML again
  showed 364 of 371 downloads before the first nested build finished.
  JS compilation and linking were reused inside TestKit. The Vitest
  comparison file took 30s against 106s previously. Different load
  and scheduling prevent assigning the overall difference to MINT-39.
- Reviewed the combined change. JDK 21 `./gradlew check -q --console=plain`
  passed locally with 1,237 aggregate passes and no skips. All six logging
  cases ran on the default local path. Pinned `npm run check` passed all
  177 tests. The independent cache review supported the two narrow paths
  and called out transfer cost on functional suite hits.

## Outcome

Keep all six consumers. Reuse only TestKit dependencies and build outputs
on GitHub Actions. The reader and inspector examples now share preparation
while preserving fresh files. The pushed run predates both follow-up changes.
Check hosted cache costs on the next save and restore before widening reuse.
Investigate release separately if overall delivery time is the priority.
