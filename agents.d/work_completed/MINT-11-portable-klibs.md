# MINT-11 — Debug published TestMints across checkout paths

## Goal

Make main library KLIBs portable between release runners and let consumers
inspect published Kotlin sources from a test without editing their build.

## Flow

The platform convention records paths from the included build root. A
consumer invokes an opt-in Gradle init script to prepare matching sources
from the resolved test dependencies for Node and LLDB.

## Constraints and acceptance evidence

Compare uncached KLIB bytes across roots and resolve real source statements
from a separate consumer with no producer checkout. Verify cache reuse and
an ordinary build afterward. Keep JVM and test compilation unchanged.

## Plan

Verify the shared compiler option and the opt-in debug command on macOS arm64.

## Execution log

- RoB approved integration in TestMints during TOOL-262. All eight existing
  Standard KLIBs recorded the absolute checkout in CaptureException.kt.
- The [platform convention](../../convention-plugins/src/main/kotlin/com/zegreatrob/testmints/plugins/platforms.gradle.kts)
  now sets a relative base for main JS, Wasm and Native compilations. All
  eight Standard KLIBs matched byte for byte across two uncached roots.
- TestMints maintainers own the [debug command](../../gradle/debug-testmints.gradle).
  Ordinary Wasm links omit unavailable dependency mappings. Consumers can
  opt in for a session without changing their own build. A JS and Wasm
  consumer using TestMints only on Wasm exposed an empty JS selection.
  Skipping empty selections fixed that case. With none, the task reported
  missing TestMints sources.
- JDK 21 root check passed. A separate test consumer used the local Maven
  rehearsal artifacts. Node Inspector read JS and Wasm exception statements
  and the JS inline map resolved the callback. V8 stopped on the caller
  for that call. The macOS test passed and LLDB listed the inline and
  message lines. Live LLDB launch stalled. Clean replay restored six tasks
  from cache. Normal Wasm builds reverted to default source maps.

## Outcome

[Debugging a published dependency](../../README.md#debug-a-published-dependency)
is available for releases built with these paths. No publication performed.
