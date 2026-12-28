# MINT-43 — Can logging consumers reuse compilation and still emit fresh logs?

## Goal

A plugin author running the logging fixtures should wait for each real runner but avoid recompiling identical inputs.

## Flow

Compare the six TestKit cases with and without Gradle build caching. Inspect the nested task outcomes and output.

## Constraints and acceptance evidence

Keep distinct consumer builds and fresh console output. Require actual reuse within the first suite and real execution on repeat. Discard the trial if it only helps forced repeats or obscures consumer configuration.

## Plan

Replace the ineffective project property with a Gradle flag. Keep nested tests live. Review alongside [MINT-39](MINT-39-verification-time.md).

## Execution log

- TestKit XML reported caching disabled. The libraries agent identified overlapping Kotlin/JS inputs. The coordinator will test this separately from outer task invalidation.
- Replaced the project property with `--build-cache`. The generated
  fixture settings require fresh execution of test tasks so console checks
  cannot silently observe cached results.
- The first six-case run reused `compileTestKotlinJs` and
  `compileTestDevelopmentExecutableKotlinJs` within the suite. On the
  production edit, JVM compilations also came from cache. Forwarded logs
  showed live browser, Node and JVM tasks on both runs. All six passed,
  including the fixture that requires failed JVM and Node verdicts.
- The functional task took 135.3s during concurrent verification and 83.2s
  on the main edit. Host load and inputs differed. Neither gives an
  isolated speed estimate.

## Outcome

Kept compilation reuse for the demonstrated repeated work. The settings
apply to the disposable consumers. The shipped logging plugin is unchanged.
