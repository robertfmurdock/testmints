# <img src="test-mint-2.png" alt="Logo" width="100"> testmints ![Build](https://github.com/robertfmurdock/testmints/actions/workflows/main.yml/badge.svg?branch=master) [![Maven Central](https://maven-badges.herokuapp.com/maven-central/com.zegreatrob.testmints/standard/badge.svg)](https://maven-badges.herokuapp.com/maven-central/com.zegreatrob/testmints)

[![Gradle Libraries Update](https://github.com/robertfmurdock/testmints/actions/workflows/gradle-update.yml/badge.svg)](https://github.com/robertfmurdock/testmints/actions/workflows/gradle-update.yml)
![Gradle Wrapper Update](https://github.com/robertfmurdock/testmints/actions/workflows/update-gradle-wrapper.yml/badge.svg?branch=master)

![Latest Release](https://img.shields.io/github/v/release/robertfmurdock/testmints)
![GitHub commit activity](https://img.shields.io/github/commit-activity/m/robertfmurdock/testmints)

Do your tests have a great personality but bad breath? Looking for a way to freshen them up after a big meal of refactoring?

TestMints is here for you.

A good test is an example of a behavior someone relies on. When the test fails after
a refactoring, can the next person see what they might have broken?

TestMints runs that example in named phases. **Setup** supplies the inputs,
**exercise** calls the feature, and **verify** checks the result. Use **teardown** to
undo any changes the test made.

- [Kotlin Multiplatform](#standard), including Kotlin/JS, uses the Kotlin libraries below.
- [JavaScript and TypeScript](javascript/README.md) have an experimental npm package for Vitest and Playwright Test.

## Standard

Let's chew on a [Kotlin test from the standard suite](libraries/standard/src/commonTest/kotlin/com/zegreatrob/testmints/TestMintsTest.kt).
What should `plusOne()` do with any integer you give it?

    @Test
    fun simpleCase() = setup(object {
        val input: Int = Random.nextInt()
        val expected = input + 1
    }) exercise {
        input.plusOne()
    } verify { result ->
        assertEquals(expected, result)
    }

You could label the same steps with comments. Here the names do some work for you.
Both `exercise` and `verify` can see the setup object as `this`, and TestMints passes
the result of `input.plusOne()` straight to `verify`. Change `plusOne()` to return its
input unchanged and the assertion shows exactly what went missing.

## Requirements

All sugar here is multiplatform compliant and works great in combination with the [standard kotlin.test library](https://kotlinlang.org/api/latest/kotlin.test/index.html). The intention is to also minimize its dependencies as much as possible, to maximize portability.

## Installation
Just want to dive right in? Here's the gradle snippets to get going. Basically, make sure you've loaded maven central and then reference the library. I don't recommend using the gradle plus setting unless you like to *live on the edge*.

    repositories {
        mavenCentral()
    }
    
    kotlin {
        sourceSets {
            val commonTest by getting {
                dependencies {
                    implementation("com.zegreatrob.testmints:standard:+")
                }
            }
        }
     }

If you're an IntelliJ user (like me), you can download live templates for setting up these tests faster [here](https://github.com/robertfmurdock/testmints/raw/master/templates/IdeaLiveTemplates.zip).
After you download the file, you can import it using File | Import Settings. If you don't see import settings, you're probably sharing your IDE settings and you'll have to disable sync for a moment in order to do the import.

## Async

For tests that use Kotlin's coroutine system, the regular mints won't work - for those you'll need the alternate module: com.zegreatrob.testmints:async

    @Test
    fun plusOne() = asyncSetup(object {
        val input: Int = Random.nextInt()
        val expected = input + 1
    }) exercise {
        input.suspendPlusOne() // suspend functions can be called in the all closures
    } verify { result ->
        assertEquals(expected, result)
    }

In all test closures, suspend functionality can be used. All jobs started in the exercise lambda will end before the verify lambda starts.

If you want access to any of the involved scopes (there is a test scope, a setup scope, and an exercise scope), you can add a ScopeMint to your context object:

    @Test
    fun plusOne() = asyncSetup(object : ScopeMint() {
        val input: Int = Random.nextInt()
        val testTarget = TestTarget(exerciseScope)
    }) exercise {
        testTarget.spawnWorkOnExerciseScope()
    } verify { 
        assertEquals(true, testTarget.workComplete)
    }

You'll probably have to play with it a bit to get the hang of it, but give it a shot. So long as you can inject the "exercise scope" into your test target, you won't have to add waits for the work to be done.

Be warned: when using the async mints, you *MUST* use the form:

    @Test
    fun plusOne() = asyncSetup ...
    
and not 
    
    @Test
    fun plusOne() { 
       asyncSetup ...
    } 

In order to write tests safely on all platforms... especially KotlinJs.


## Automatic context cleanup

If setup fails halfway through, who cleans up? Look at what TestMints already
owns when the error occurs. Both tests below get the original setup error back.

- In [Kotlin](libraries/standard/src/commonTest/kotlin/com/zegreatrob/testmints/CloseableContextTest.kt),
  `closesContextWhenAdditionalSetupThrows` gives TestMints an `AutoCloseable`
  before the failing step. It closes exactly once. A provider that throws
  before returning the context must clean up its own resources.
- In [JavaScript](javascript/test/core.test.ts), each successful `scope.using()`
  registers a release. When setup finds the member table unavailable, TestMints
  skips explicit teardown but still rolls back the transaction before
  disconnecting from the database.

Kotlin's `setup` and `asyncSetup` close a per-test `AutoCloseable` after
explicit teardown, if supplied. Once TestMints has the context, cleanup
also runs on failure. On the JVM this includes `java.lang.AutoCloseable`
and `java.io.Closeable`.

A context returned by `sharedSetup` closes after `sharedTeardown`. A nested
template that reuses its parent's context leaves cleanup to the parent.
A fresh context returned by `mergeContext` closes after each test. Cached
`beforeAll` contexts keep their existing lifetime. Custom template wrappers
can use `use` or `try/finally` to close resources they acquire.

If signing in can fail, [return the client before signing in](docs/partial-setup.md)
so TestMints can close it. If several tests share one connection,
[close it from a suite hook](docs/cached-template-cleanup.md) after the last user finishes.

## I Still Don't Get It...

For more on the thinking, read these two essays:

[The Quality of Test](https://medium.com/@robert.f.murdock/the-quality-of-test-52a641cfe0f3)

An essay about what the right priorities should be when writing tests. 

[The Flavor of Mint](https://medium.com/@robert.f.murdock/the-flavor-of-mint-fe3f27dbfd53)

An essay about an attempt to embed those priorities in the test code itself.

## Build and test

Run `./gradlew assemble check` at the repository root for both languages.
See the JavaScript guide for [package checks](javascript/README.md#development)
and [which releases go to npm](javascript/README.md#versions).

## Debug a published dependency

For TestMints releases built with relative KLIB paths, download the
[debug init script](gradle/debug-testmints.gradle) and run this from your
Kotlin Multiplatform consumer. Replace the path with the saved file.
For a subproject, use its task path, such as `:app:debugTestMints`.

```sh
./gradlew -I /path/to/debug-testmints.gradle --no-configuration-cache \
  -Pkotlin.compiler.execution.strategy=in-process debugTestMints
```

The task prepares test executables and matching source JAR contents under
`build/testmintsDebug`. It leaves your build files unchanged. Use the printed
directories to launch the JS test entry in Node or import the Wasm test
module and call `startUnitTests()`. For Native, start LLDB in the printed
source directory with the test executable the task reports.

Verified with Gradle 9.9.4, Kotlin 2.5.0 and the default JS, Wasm JS and
macOS arm64 target names. Older KLIBs with absolute source paths can still
point to the original checkout.

## Agent skill

The [TestMints skill](skills/testmints/SKILL.md) covers writing and reviewing tests in both
languages. It includes separate references for Kotlin and JavaScript.

- In Codex, ask `$skill-installer` to install
  [the skill folder from GitHub](https://github.com/robertfmurdock/testmints/tree/master/skills/testmints).
  Invoke it with `$testmints` or let Codex discover it from your request.
- For another agent that supports `SKILL.md`, copy the complete `skills/testmints` folder into
  that agent's skills directory.

## Where did minenzyme, minreact, or react-data-loader go?

Those now live in the [JsMints repo!](https://github.com/robertfmurdock/jsmints), under new version numbers. Those were never really intended to be part of the testmints multiplatform suite, so it made sense to give them their own home.

## But wait! There's more!

If you like the testmints lifecycle, you may also benefit from testmints lifecycle logging! There's now a Gradle plugin that will configure logging for each stage of your test - "setup start", "setup end", etc.

Why would you want that? Well, figuring out what's not working in a test is sometimes less obvious than we'd like. With log messages indicating where things went wrong, you can more clearly see when what you *thought* was a `exercise` problem actually is a `setup` problem.

For more information, see the [readme](plugins/mint-logs-plugin/README.md).

If a `MintReporter` callback throws, standard and async mints continue the test and
cleanup. The test's own failures still reach the runner. This includes a change
for reporters that make assertions. An assertion inside a callback now produces
a diagnostic. To fail the test, record the observation and assert in `verify`.

By default, TestMints prints the callback name and exception to standard output.
Exception messages may contain application data. To collect diagnostics
elsewhere, import `com.zegreatrob.testmints.report.isolatingFailures` and supply
`reporter.isolatingFailures { callback, cause -> diagnostics += callback to cause }`
as your reporter. Use a separate destination that can handle concurrent calls
when sharing a reporter. If the handler throws, TestMints tries standard output.

With Mint Logs applied, add `-PmintTimings` to a JVM or JS Node test run to
[inspect and compare phase costs](plugins/mint-logs-plugin/README.md#record-phase-timings)
without editing tests. To count requests or measure a shared sign-in once,
[observe those operations directly](docs/phase-costs.md).

## Acknowledgements

Logo courtesy of Abs King!

Thanks for all the feedback on the library to anybody who's tried it. I hope it continues to be useful, and or inspires even better ideas!
