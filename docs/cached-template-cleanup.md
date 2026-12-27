# Close a cached client after the suite

A directory test fails. The next test still needs the same open connection.
Keep the client in a fixture that lives for the whole suite and register
one close with the runner. Only the runner knows when the last test ends.

## Give both templates the same client

Each `beforeAll` caches its own return value. Both get it from one `lazy`
so either test can run first or alone. At suite end, `isInitialized()` lets
us skip cleanup if no test used the client. Reading `client.value` without
that guard would open a connection just to close it.

The example uses a standalone Kotlin Multiplatform project dedicated to
tests. Put this file in its `commonMain` with `kotlin("test")` and
`com.zegreatrob.testmints:async` (tested with 12.8.0, which also brings in
`standard`). The in-memory client opens and closes synchronously. Its lookup
yields to simulate a suspending API.

```kotlin
import com.zegreatrob.testmints.async.asyncTestTemplate
import com.zegreatrob.testmints.testTemplate
import kotlin.test.assertEquals
import kotlin.test.assertNull
import kotlinx.coroutines.yield

class DirectoryClient : AutoCloseable {
    private val addresses = mutableMapOf("alex" to "alex@example.com")
    private var closed = false

    fun addressOf(name: String): String? {
        check(!closed) { "Directory already closed" }
        return addresses[name]
    }

    suspend fun lookup(name: String): String? {
        yield()
        return addressOf(name)
    }

    override fun close() {
        check(!closed) { "Duplicate close" }
        closed = true
        addresses.clear()
    }
}

class DirectoryChecks {
    private val client = lazy { DirectoryClient() }
    private val directory = testTemplate(beforeAll = { client.value })
    private val onlineDirectory = asyncTestTemplate(beforeAll = { client.value })

    fun knownMemberHasAnAddress() = directory() exercise {
        addressOf("alex")
    } verify { address ->
        assertEquals("alex@example.com", address)
    }

    fun unknownMemberHasNoAddress() = onlineDirectory() exercise {
        lookup("sam")
    } verify { address ->
        assertNull(address)
    }

    fun close() {
        if (client.isInitialized()) client.value.close()
    }
}
```

## JUnit Jupiter on the JVM

Put this in `jvmTest` with Jupiter and run `jvmTest` on the JUnit Platform.
`PER_CLASS` keeps both tests and `@AfterAll` on one instance.

```kotlin
import org.junit.jupiter.api.AfterAll
import org.junit.jupiter.api.Test
import org.junit.jupiter.api.TestInstance

@TestInstance(TestInstance.Lifecycle.PER_CLASS)
class DirectoryTest {
    private val directory = DirectoryChecks()

    @AfterAll
    fun closeDirectory() = directory.close()

    @Test
    fun knownMemberHasAnAddress() = directory.knownMemberHasAnAddress()

    @Test
    fun unknownMemberHasNoAddress() = directory.unknownMemberHasNoAddress()
}
```

## Mocha on Node.js

This is a standalone Kotlin/JS executable loaded by Mocha with its BDD
interface. Put the registration in `jsMain`. Keep the callback return type
as `Any?` so the async test returns its promise to Mocha. A callback typed
as `() -> Unit` can lose a rejected promise and leave a failing test green.

```kotlin
private external fun describe(name: String, register: () -> Unit)
private external fun after(close: () -> Unit)
private external fun it(name: String, test: () -> Any?)

fun main() {
    describe("Directory") {
        val directory = DirectoryChecks()
        after(directory::close)

        it("known member has an address", directory::knownMemberHasAnAddress)
        it("unknown member has no address", directory::unknownMemberHasNoAddress)
    }
}
```

With Kotlin 2.5.0 and `js { nodejs(); binaries.executable() }`, run
`./gradlew compileDevelopmentExecutableKotlinJs` and pass the generated
entry file to Mocha. For a project named `directory`, the command is

```sh
mocha build/compileSync/js/main/developmentExecutable/kotlin/directory.js
```

To check your runner integration, change `assertNull(address)` to
`assertEquals("sam@example.com", address)` and throw `error("logout refused")`
after `addresses.clear()`. Look for two failures, one in the unknown member
test and one in the suite hook. If only logout fails, check that the runner
received the async result.

## Choose the owner

- Keep this fixture inside one class or one `describe`. Register the hook
  before any test uses the client. Let a close failure reach the runner so
  it can report both the failed test and the failed hook.
- A fresh closeable returned by `mergeContext` belongs to that invocation.
  A reused parent stays with its parent. Neither should close this cached
  client. Use `sharedSetup` for a fresh client per test if your runner lacks
  a suite hook or the client cannot safely serve concurrent tests.
- Await each user's work before returning. A suite hook cannot protect
  detached jobs, a timed-out task still using the client or a killed worker.
  A client that needs suspending open or close also needs a fixture that
  owns and awaits that work.
