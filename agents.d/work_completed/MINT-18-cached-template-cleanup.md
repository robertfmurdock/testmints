# MINT-18 — Identify who can close a cached beforeAll resource

## Goal

Give suite authors a working way to release a cached client once its last
user finishes. Decide where runner hooks suffice and whether a template
needs an explicit disposal operation.

## Flow

Run two mints against one lazy client. Fail the first verification and use
the same open client in the second. End the suite and observe one close.
End a second suite without ever using its template.

## Constraints and acceptance evidence

Check identity, initialization count and the complete use and close sequence.
Closing after each test or initializing an unused client just to close it
must fail. Hold an async user open and check it finishes before disposal.
Distinguish fresh merged contexts from the cached value and borrowed parents.
Show how a failed close surfaces alongside an earlier test failure.

## Plan

1. Exercise real suite hooks on JVM and a JS runner with standard and async
   examples. Identify which owner actually knows the suite has ended.
2. Compare a caller-owned fixture with explicit disposal if needed. Document
   a working recipe, unsupported runner boundaries and a recommendation.
   A manual invocation alone cannot establish runner integration.

## Execution log

- Compared JMIN-4/10 in testmints-js at 9708b4b with StandardMintDispatcher,
  AsyncMintDispatcher and both TestTemplate implementations. Kotlin uses
  lazy values or deferred work. [Suite cleanup](../../CLOSEABLE_CONTEXT_LOG.md#merged-contexts-and-suite-cleanup)
  remains deferred. A JS worker lifetime cannot establish a Kotlin suite boundary.
- In an isolated build from 6b15f92, ran JUnit Jupiter 6.1.3 and Mocha
  11.8.0 with one fixture per suite. Deliberately failed standard verify,
  checked the async receiver was the same client, and held its lookup on a
  CompletableDeferred. Both runners reported the first assertion and the
  throwing close separately. The observed sequence on both was
  `open, use alex, first verify, pending, release, use sam, second verify, close`.
  A second suite using only local data recorded no client events.
- Closing early failed the pending user's open check. Reading the lazy
  unconditionally at suite end changed the unused trace to `open, close`.
  Dropping the JS promise still produced the expected sequence in one run.
  A deliberate async assertion exposed the false pass. Returning the result
  restored that failure in Mocha. Removed the faults and all three probe
  tests passed per runner.
- Extracted the [recipe](../../docs/cached-template-cleanup.md) into a
  standalone consumer of TestMints 12.8.0 using Kotlin 2.5.0 and JDK 21.
  Ran `./gradlew -p build/mint18 --offline jvmTest compileDevelopmentExecutableKotlinJs`
  and loaded the compiled directory.js in Mocha. Both tests passed on each.
  Tried the guide's wrong address and logout error. Both failures appeared
  in JVM XML and Mocha output. Restored and reran both suites green.

## Outcome

Recommend a suite-owned lazy client and one runner hook. The two templates
can share that client and the hook can leave it uninitialized. A template
disposal method would still need someone to identify the last user and
coordinate both templates. These examples need no new TestMints API.

Keep fresh merged values under per-invocation cleanup and reused parents
with their existing owner, as covered by the standard and async
CloseableContextTest suites. The experiment covers synchronous open and
close with awaited users in sequential suites. It establishes no guarantee
for detached work, concurrent clients, process termination or other runners.
