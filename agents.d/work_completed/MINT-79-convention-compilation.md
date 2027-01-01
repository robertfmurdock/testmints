# MINT-79 — Make convention plugin test compilation reproducible

## Goal

Compile convention plugin tests reliably from the same sources on PR and master builds.

## Flow

Compare the [PR build](https://github.com/robertfmurdock/testmints/actions/runs/53203008992)
and the [master build](https://github.com/robertfmurdock/testmints/actions/runs/53205742528)
and reproduce the failure on the merged tree.

## Constraints and acceptance evidence

Keep the tests and internal visibility intact. Distinguish a simulated
metadata loss from an observed cause. Verify with caching enabled.

## Plan

Trace compiler inputs, isolate the failure and verify the fix under both versions.

## Execution log

- Both clean standalone compiles passed. Withholding the main kotlin_module
  file reproduced all five errors. Restoring it made compilation pass.
- Compared the archived functionalTest XML. In both runs TestKit rebuilt
  convention-plugins because its own Gradle home changed classpath snapshot
  paths. Its compiler listed the checkout's build/classes/kotlin/main as
  output, the same directory the outer test compiler reads. The PR compiled
  tests at 21:41:12 UTC before TestKit started at 21:41:47. On master TestKit
  started at 22:03:23 and the outer compilation failed at 22:04:55.
- A local nested build with the same Gradle home skipped compilation. With a
  separate home and the original includes, a filesystem probe observed
  the module disappear for 3.14 seconds during a successful nested build.
  No manual deletion or forced recompilation was involved.
- Moved the included builds under the functional test task's temporary
  directory. Sync the declared inputs once per task execution so all
  consumers can still reuse compiled outputs. Include the root catalog
  and version exclusions used by the convention plugins.
- Compared ze-great-tools' Fingerprint CompositeProject fixture and TOOL-279
  through TOOL-281. Reuse downloads and isolate composite sources. Keep
  [the real consumer checks](../work_completed/MINT-46-logging-consumers.md)
  because they exercise plugin resolution, runner output and verdicts.

- On JDK 21, ran `./gradlew :plugins:mint-logs-plugin:functionalTest --rerun :convention-plugins:compileTestKotlin --rerun --max-workers=2 -Pversion=12.9.4`.
  All six consumers passed. The XML showed the nested compiler writing to
  `build/tmp/functionalTest/fixture/convention-plugins/build/classes/kotlin/main`.
  The original metadata retained its inode and modification time. Later
  consumers reported the nested compilation up to date.
- The full JDK 21 `./gradlew check -q --console=plain --max-workers=2 -Pversion=12.9.4-SNAPSHOT --no-daemon`
  passed with Kotlin/Native cache warnings. The six consumers and 22
  convention plugin tests ran with overlapping suites and no failures.
  The nested module was replaced while the outer one stayed unchanged.

## Outcome

TestKit can rebuild the plugin and library sources without replacing
classes or Kotlin metadata used by the enclosing build. CI did not capture
the exact file deletion on the failed runner. The local reproduction and
the two archived task timelines identify a race that fits the failure.
