# Close the client even when sign-in fails

A test opens a temporary workspace and a client, then signs in. Where you
put `signIn()` determines whether TestMints can close the client.

```kotlin
val inWorkspace = testTemplate(sharedSetup = { Workspace() })

@Test
fun savesADraft() = inWorkspace(contextProvider = { Client(it) }) {
    signIn()
} exercise {
    saveDraft("Hello")
} verify { draft ->
    assertEquals("Hello", draft.text)
}
```

The template owns a fresh workspace for each test. The provider returns a
fresh client. Both implement `AutoCloseable`. By the time additional setup
calls `signIn()`, each resource has an owner. A rejected sign-in skips
exercise, verification and explicit teardown. TestMints still closes the
client, then the workspace. On success both stay open through explicit
teardown.

Try moving sign-in into the provider with `Client(it).apply { signIn() }`.
If sign-in throws, the provider never returns the client. Only the workspace
gets closed. Likewise, a constructor that throws must release anything it
acquired internally.

For a suspending sign-in, use `asyncTestTemplate` and change the call to
`inWorkspace.with(contextProvider = { Client(it) }) { signIn() }`. Return
the entire chain from the test.

## When the caller needs an authenticated client from the start

Put the acquisitions around the test in a custom wrapper. This lets the
wrapper finish signing in before it hands the client to TestMints.

```kotlin
val signedIn = testTemplate<Client>(wrapper = { test ->
    Workspace().use { workspace ->
        Client(workspace).use { client ->
            client.signIn()
            test(client)
        }
    }
})
```

Start the test with `signedIn() exercise { … }`. Use `asyncTestTemplate`
for a suspending wrapper. The two `use` blocks own cleanup. Keep the call
to `test(client)` inside both blocks. Leave borrowed or cached resources
with their existing owner.

On the JVM, if sign-in and client close both throw, `use` attaches the close
failure to the sign-in exception as a suppressed exception. With coroutines,
look for that exception in the cause chain too. The first recipe reports
both failures in `CompoundMintTestException.exceptions`.

## Try a rejected sign-in

Copy this test into a JVM test source set with TestMints `standard` and
`kotlin.test`. The outer mint lets you inspect what happened after the
inner test finished, including every release.

```kotlin
import com.zegreatrob.testmints.CompoundMintTestException
import com.zegreatrob.testmints.setup
import com.zegreatrob.testmints.testTemplate
import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertIs

class WorkspaceTest {
    private class Workspace(val events: MutableList<String>) : AutoCloseable {
        override fun close() {
            events += "delete workspace"
        }
    }

    private class Client(val workspace: Workspace) : AutoCloseable {
        fun signIn() {
            workspace.events += "sign in"
            error("credentials rejected")
        }

        override fun close() {
            workspace.events += "close client"
            error("disconnect failed")
        }
    }

    @Test
    fun rejectedSignInStillClosesTheClientBeforeDeletingTheWorkspace() = setup(object {
        val events = mutableListOf<String>()
        val inWorkspace = testTemplate(sharedSetup = { Workspace(events) })
    }) exercise {
        runCatching {
            inWorkspace(contextProvider = { Client(it) }) {
                signIn()
            } exercise {
                events += "save draft"
            } verify {
                events += "verify"
            }
        }.exceptionOrNull()
    } verify { failure ->
        assertEquals(listOf("sign in", "close client", "delete workspace"), events)
        val errors = assertIs<CompoundMintTestException>(failure).exceptions.values
        assertEquals(listOf("credentials rejected", "disconnect failed"), errors.map { it.message.orEmpty() }.sorted())
    }
}
```

## If cleanup must suspend

A synchronous `close()` can run while a coroutine unwinds from cancellation.
A suspending operation such as returning a remote lease can immediately
encounter cancellation again. If `sharedSetup` returns the lease, use
`sharedTeardown` to release it. If setup throws before returning, it must
unwind its own acquisitions. TestMints also closes a fresh `AutoCloseable`
after shared teardown, so give the lease a single release path.

Protect just the suspending operation, for example
`withContext(NonCancellable) { withTimeout(1_000) { lease.release() } }`.
Choose a timeout that fits the operation. A timeout relies on cooperative
cancellation. It cannot stop a blocking call or guarantee a remote release.

These examples assume the mint itself unwinds. A runner timeout or a
terminated process gives no assurance that cleanup finished.
