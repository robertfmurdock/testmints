# <img src="test-mint-2.png" alt="Logo" width="100"> testmints ![Build](https://github.com/robertfmurdock/testmints/actions/workflows/main.yml/badge.svg?branch=master) [![Maven Central](https://maven-badges.herokuapp.com/maven-central/com.zegreatrob.testmints/standard/badge.svg)](https://maven-badges.herokuapp.com/maven-central/com.zegreatrob/testmints)

[![Gradle Libraries Update](https://github.com/robertfmurdock/testmints/actions/workflows/gradle-update.yml/badge.svg)](https://github.com/robertfmurdock/testmints/actions/workflows/gradle-update.yml)
![Gradle Wrapper Update](https://github.com/robertfmurdock/testmints/actions/workflows/update-gradle-wrapper.yml/badge.svg?branch=master)

![Latest Release](https://img.shields.io/github/v/release/robertfmurdock/testmints)
![GitHub commit activity](https://img.shields.io/github/commit-activity/m/robertfmurdock/testmints)

Looking for TypeScript? The [JavaScript package](javascript/README.md) uses Vitest and Playwright.
Run `./gradlew :javascript:check` for that suite or `./gradlew assemble check` for both languages.
The first changed npm package after 0.0.x takes the shared TestMints version. Kotlin-only releases
leave gaps on npm.

Do your tests have a great personality but have bad breath? Just looking for a way to freshen up your tests after a big meal of refactoring?

Testmints is here for you.

Testmints is a low-cal solution to bring a tiny bit of sugar to your Kotlin tests, hopefully improving readability and just generally making things less smelly.

Don't like the flavor? Submit a PR, or just don't use em. :-D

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


## Standard

Lots of people attempt to organize their tests in a setup, exercise, verify style, sometimes using the language given, when, then. You'll frequently see these tests written as such:

    @Test
    fun plusOne() {
        // Setup, or Given
        val input: Int = Random.nextInt()
        val expected = input + 1
        // Exercise, or When
        val result = input.plusOne()
        // Verify, or Then
        assertEquals(expected, result)
    }

This works alright, but the comments are a little smelly. Some people might simply delete these comments, and use blank lines to indicate a section break. The trouble is though, that the comments are actually communicating something valuable to the reader - the name and intent of the section! And if you use blank lines to divide using these meaningful sections, then you can't use them again to break things up for any other reason.

As tests get more complex, this can be confusing, and programmers reading the test may find it difficult to identify what is exactly being tested. And if they can't figure the structure of the test out correctly, it'll be more difficult for them to maintain and understand the original intent behind the test as things change.

Let's chew on the standard mints and see what we can do!

    @Test
    fun plusOne() = setup(object {
        val input: Int = Random.nextInt()
        val expected = input + 1
    }) exercise {
        input.plusOne()
    } verify { result ->
        assertEquals(expected, result)
    }

Whoa whoa whoa. So, we've replaced the comments with functions! This forces us to organize the test into sections. We store the data required for the setup on an anonymous kotlin object, to which the exercise and verify sections have "this" access. The return value from the exercise section is passed onto the verify section as a parameter.

By using this style, we've retained all the benefits of the comments, and formalized them, and, *hopefully*, made the test more expressive as a result in about the same amount of space (about 9 - 10 lines).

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

When a per-test context passed to `setup` or `asyncSetup` implements Kotlin's
`AutoCloseable`, Testmints calls `close()` after explicit teardown, if supplied.
Cleanup also runs if a test phase fails after the context has been obtained.
On the JVM this includes `java.lang.AutoCloseable` and `java.io.Closeable`.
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

Install the [Testmints skill](skills/testmints/) for guidance on writing and reviewing tests with
Testmints. The test-design guidance is shared across languages, with runnable Kotlin examples.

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
