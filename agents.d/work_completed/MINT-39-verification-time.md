# MINT-39 — Coordinate the review of TestMints build time and test architecture

## Goal

Shorten the time from a contributor’s edit to a trustworthy result. Leave
the code easier to change and the tests at least as good at teaching the
API and catching mistakes. One coordinating agent owns the baseline, writes
and assigns the work cards, reviews the combined changes and reports the
cumulative result. Keep this card open through delivery and remeasurement.

## Flow

1. Follow representative Kotlin and TypeScript edits through focused checks
   and [root check](../../build.gradle.kts). Establish what contributors wait
   for locally. Compare with [Linux CI](../../.github/workflows/main.yml),
   which also assembles versioned artifacts.
2. Have agents examine distinct parts of verification. Bring their findings
   together here. Which work buys confidence, which repeats a decision that
   belongs elsewhere, and which actually delays a result?
3. Write cards for the best independent opportunities. Have agents implement
   and verify them. Review the integrated result, measure again and choose
   the next work from the new evidence. Repeat until the remaining work
   no longer justifies its cost.

## Constraints and acceptance evidence

- Keep local edit cycles and CI results separate. Record revision, command,
  host load, workers, warm-up and cache state. Check task outcomes, executed
  scenarios, skips and unavailable targets. A no-change run can reveal
  repeated work. It cannot stand in for the edit.
- Use the same edit and starting state for each repetition. Begin with
  three comparable observations per local baseline and final workload.
  Show individual times, median and range. For close calls, interleave old
  and new runs on a quiet host. Repeat while another sample could change
  the decision. If the effect remains inside normal variation, report it
  as unresolved. Explain moved or unmatched cases. Summed phases overlap
  across workers and omit work outside tests.
- For each moved or retired assertion, name the caller's promise, a plausible
  fault and the surviving observation. Try the most doubtful fault locally,
  check the failure reason and restore the code. Keep real integration
  evidence wherever the interaction matters. For example, a reporter can
  demonstrate how it records a failure, but only the runner can show that
  a failed mint actually fails the run.
- Use TestMints to test TestMints. Preserve fresh state, cleanup, failure
  visibility and [intentional lifecycle differences](../context/LIBRARY_DESIGN.md#lifecycle-ownership).
  Keep public APIs, supported targets and verification obligations intact.
  Apply the [two review passes and fresh reader guidance](../context/TESTING.md#review-the-final-suite-twice)
  to reworked suites. Readability and teaching value must each meet the
  9/10 bar.

## Plan

1. **Establish the baseline.** Use JDK 21, existing reports and a Gradle
   task timeline. Identify the chain of work that determines completion.
   Separate configuration, compilation and linking, tool startup, fixtures
   and test execution. Record how to reproduce each workload and what size
   of improvement would matter given its frequency and observed spread.
2. **Divide the review.** Assign read-only agents distinct areas covering
   the [five included builds](../../settings.gradle.kts) and root checks.
   Cover multiplatform libraries, plugin consumers, build conventions and
   the npm package. For each costly boundary, ask what failure only it can
   expose, who owns the decision and how much wait could disappear.
   Include work outside test bodies. Use [JVM and Node timings](../../plugins/mint-logs-plugin/README.md#record-phase-timings)
   or [Vitest comparisons](../../javascript/README.md#did-setup-get-cheaper)
   where useful. Count repeated operations directly when it matters.
   Keep probes disposable. Request short findings with evidence and gaps.
3. **Choose the next batch.** Merge overlapping findings. Rank by likely
   elapsed saving, frequency, design and evidence gains, risk and effort.
   Ask an independent reviewer to challenge an expensive or uncertain
   proposal before investing in it. Record rejected ideas here with the
   evidence that would reopen them. Avoid a card for every lead.
4. **Write and delegate.** The coordinator allocates IDs one at a time
   using the [checklist](../context/WORK_CHECKLIST.md). Link each new card
   both ways. Give it an independently useful outcome, named files or
   subsystem, caller example, failure to preserve and focused comparison.
   Assign one owner per card. Parallelize disjoint work. Serialize shared
   edits and reserve the machine for timing runs. Workers own their code,
   focused checks and card logs. The coordinator owns this index and
   schedules [fresh readers](../context/fresh-reader.md) for reworked suites.
5. **Integrate and repeat.** Review each change against its promise and
   the combined diff for lost checks or duplicated decisions. Run
   [affected suites and root verification](../context/GRADLE.md#verification).
   Retain, revise or discard each trial. Record design wins separately
   from demonstrated speedups. Remeasure the affected path after each
   batch and rerank even after a successful change. Reuse evidence while
   its inputs still hold. Reopen a reviewed area only on new evidence.
6. **Close on diminishing returns.** Account for every reviewed area and
   linked card. Have a fresh agent challenge the strongest remaining
   opportunity and any gaps in the combined evidence. Continue if a
   worthwhile change remains. Otherwise compare the integrated result
   directly with the original baseline, including focused and root waits,
   available CI evidence, design changes, preserved failures, regressions
   and uncertainty. Never add individual savings to estimate the total.

## Execution log

- 2026-12-28 — Reviewed the dashboard's [cost audit](https://github.com/robertfmurdock/ze-great-dashboard/blob/1585a44/docs/logs/test-architecture-log.md#2026-12-22--test-cost-audit).
  [DASH-63](https://github.com/robertfmurdock/ze-great-dashboard/blob/1585a44/docs/work/archived/DASH-63-widget-timeout-evidence.md)
  kept browser delivery and proved cancellation at the server deadline.
  [Shared packing](https://github.com/robertfmurdock/ze-great-dashboard/blob/1585a44/docs/logs/browser-test-audit.md#when-sharing-added-a-wait)
  removed repeated work but added a prerequisite. Even [unchanged code](https://github.com/robertfmurdock/ze-great-dashboard/blob/1585a44/docs/logs/browser-test-audit.md#comparing-the-same-code-with-itself)
  varied from 4.9 to 7.7 seconds. The first draft limited the review
  to one pilot. That would leave the next bottleneck unexamined.
- 2026-12-28 — Adopted the independent design challenge from
  [DASH-116](https://github.com/robertfmurdock/ze-great-dashboard/blob/1585a44/docs/work/archived/DASH-116-verification-architecture.md).
  Keep one rolling index here so later agents can resume without repeating
  the survey. Checked root wiring and [comparison examples](MINT-36-phase-comparison.md#outcome).
  [MINT-29](../work/MINT-29-operation-timings.md) is independent of this review.

### Baseline and work index

- 2026-12-28 — Started from `71759352` on macOS arm64, Corretto 21,
  default parallelism (12 worker leases), configuration and build caches
  enabled. Ran `./gradlew check --profile --console=plain` to warm up.
  For each repetition rename `TestMintsTest.ExampleUsage.simpleCase`
  with a unique suffix, run `:libraries:standard:jvmTest` then `check`.
  Restore it, suffix the first title in `javascript/test/core.test.ts`,
  run `:javascript:check` then `check` and restore. Use the same flags
  throughout. The second root check includes restoring Kotlin outputs
  from cache. Focused and root columns measure separate invocations.
- Linux Build steps took [294](https://github.com/robertfmurdock/testmints/actions/runs/52330096325),
  [130](https://github.com/robertfmurdock/testmints/actions/runs/52335833857),
  [126](https://github.com/robertfmurdock/testmints/actions/runs/52340369683)
  and [429 seconds](https://github.com/robertfmurdock/testmints/actions/runs/52367567708).
  Both shorter runs restored the logging suite from cache. On the last run
  plugin verification finished over three minutes after JavaScript. These
  are different revisions with versioned assembly on fresh hosts.
- Prioritize repeatable savings of several seconds on everyday checks or
  a simpler owner for a costly decision. The first test rename spent 108
  of 110 root seconds on a plugin fixture. Warm staging and consumption
  took 13.5 and 13.2 seconds sequentially, overlapping a 21.5 second npm
  check. Address all three paths before judging the combined wait.
- Reviewed library reports and target graph. Native linking, browser
  registration and runner-specific failures are distinct proofs. Keep the
  cross-links even where the host skips execution. Convention plugins and
  plugin consumers were already up to date outside the fixture paths.

| Card | Scope and owner | Status or decision | Evidence and effect on the next batch |
| --- | --- | --- | --- |
| [MINT-42](MINT-42-logging-fixture.md) | Libraries agent | Kept | Stop invalidating TestKit on library test edits. |
| [MINT-40](MINT-40-action-staging.md) | Build agent | Kept | Preserve real consumers while reusing the same publications. |
| [MINT-41](MINT-41-comparison-boundary.md) | Runner agent | Kept | Separate comparison decisions from runner startup. |
| [MINT-43](MINT-43-fixture-compilation.md) | Coordinator | Kept | Reuse compilation inside the logging fixtures while forcing real runner output. |
| [MINT-44](MINT-44-worker-retry.md) | Runner agent | Kept | Observe raw events and saved results from one worker replacement. |

### Review after the first batch

- The three intermediate root checks after Kotlin edits took 23.64, 23.53
  and 21.16 seconds. After TypeScript edits they took 21.33, 16.95 and
  18.41 seconds. Playwright overtook comparison. A fresh reviewer found
  the same retry launched twice. MINT-44 joins the observations, leaving
  the actual timeout and inspector actions distinct.
- Reviewed the changed suites with fresh readers. Earlier runner failures,
  interrupted retries and duplicate phase evidence now have direct reader
  checks. An attempt ID collision across test IDs was speculative. Vitest
  generates UUIDs and Playwright includes the test ID. The independent
  worker review traced a sequence reset through the raw event assertion.
- Kept the five consumer builds after independent challenge. They vary
  plugin version, root versus child application and BOM resolution. Each
  case has its own build classpath. Revisit if a less expensive real
  consumer can preserve these distinctions. Avoid caching the entire npm
  result while its installation, browser and live diagnostics matter.

### Final comparison

Elapsed seconds from wrapper invocation through exit. Samples show the
full range. One-minute host load ranged from 12 to 30 at baseline starts
and 24 to 41 at final starts. Configuration and compiler warm-up affected
the first focused checks. The third baseline overlapped a card lookup.
These are observations on one busy machine.

| Check | Baseline | Median | Final | Median |
| --- | --- | ---: | --- | ---: |
| Standard JVM | 9.57, 2.83, 2.39 | 2.83 | 2.34, 2.22, 2.27 | 2.27 |
| Root after Kotlin | 110.38, 106.83, 117.11 | 110.38 | 23.31, 21.72, 20.82 | 21.72 |
| JavaScript | 23.60, 21.45, 21.22 | 21.45 | 13.69, 12.84, 13.51 | 13.51 |
| Root after TypeScript and Kotlin restoration | 25.23, 25.00, 27.56 | 25.23 | 18.91, 17.53, 16.77 | 17.53 |

- All six final root runs kept logging functional tests and publication
  staging up to date. The five consumers and JavaScript still executed.
  Comparison fell from 17.8–18.9s to 8.3–8.8s on focused JavaScript
  checks. The last retry consolidation removed a launch. Its independent
  effect on wall time is unresolved. Avoid attributing the small JVM
  difference to these changes.
- Checked the distinct final Kotlin suffix in 53-case reports on JVM,
  JS Node, Wasm Node, macOS arm64 and iOS simulator. Linux and MinGW
  linked but skipped execution on this Mac. Restoring Kotlin recovered
  cached outputs, including the JVM test result.
- Root totals rose from 1,233 to 1,237. Two missing-side checks and
  three saved-reader examples joined the suite. Two worker scenarios
  became one. Local totals include reused results. With all temporary
  edits restored, JDK 21 `./gradlew check -q --console=plain` passed,
  as did `npm run check` in javascript (177 tests across 16 files).
  Checked the combined diff, card references and current master at
  `71759352`. No ID collisions.

## Outcome

The common test edit no longer runs unrelated plugin consumers inside
TestKit. Comparison policy is directly testable, and the packaged CLI
still proves the wiring. Median root waits fell by 88.66s after Kotlin
and 7.70s after TypeScript with Kotlin restoration. No new CI run was
triggered. Cold builds and production edits still pay for fresh work.

Stop here. The remaining TypeScript root path spent 14.3–16.4s in clean
consumers alongside 13.2–15.1s in npm. Further changes to either path
alone have limited headroom. Revisit if a specific consumer dominates,
a new redundant boundary appears or fresh Linux evidence changes the
ranking.
