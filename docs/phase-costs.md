# Did sharing sign-in save work?

For per-test phase totals, [run the plugin](../plugins/mint-logs-plugin/README.md#record-phase-timings)
on existing tests. Use the local reporter below when you need to count
requests or distinguish multiple visits inside one test. It takes the
place of the plugin reporter for those mints.

Two visits can spend time waiting for the same sign-in. Time the sign-in
inside `beforeAll` and give each visit its own reporter. The first number
tells you how much work the suite did to sign in. The others tell you how
long each visitor waited to start exercise.

For example, suppose async sign-in takes 10 ms. A second visit starts 4 ms later
and a third arrives after sign-in. Each visit also needs 3 ms to get ready.

| Visit | Setup | Exercise requests | Exercise | Verify | Cleanup |
| --- | ---: | ---: | ---: | ---: | ---: |
| First | 13 ms | 2 | 6 ms | 2 ms | 7 ms |
| Second, request fails | 9 ms | 1 | 3 ms | — | 7 ms |
| Later | 3 ms | 2 | 6 ms | 2 ms | 7 ms |

These controlled times come from async mints with a single 10 ms sign-in. Adding up setup
counts some of that time twice. The second visit skipped verification.
A missing observation should stay blank.

## Try two visits

Put these two files in a test source set with TestMints `async` and
`kotlin.test`. This smaller example runs two successful visits in sequence.
Look for one preparation, two summaries and one request per visit. Use
the counts to check reuse even if the clock rounds a duration to zero.

```kotlin
package costs

import com.zegreatrob.testmints.async.asyncSetup
import com.zegreatrob.testmints.async.asyncTestTemplate
import com.zegreatrob.testmints.async.waitForTest
import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.time.Duration
import kotlin.time.TimeSource

class BoardTest {
    private class Client(val account: String, var onRequest: (() -> Unit)?) : AutoCloseable {
        fun openBoard(): String {
            onRequest?.invoke()
            return "$account's board"
        }

        override fun close() { onRequest = null }
    }

    @Test
    fun twoVisitsShareOneSignIn() = asyncSetup(object {
        val preparations = mutableListOf<Duration>()
        val signedIn = asyncTestTemplate(beforeAll = {
            val start = TimeSource.Monotonic.markNow()
            val account = "Alex" // Substitute the suite's sign-in call here.
            preparations += start.elapsedNow()
            account
        })
    }) exercise {
        List(2) {
            val costs = Costs()
            val measured = costs.asyncTestTemplate<String>(wrapper = { run ->
                costs.beginSetup()
                signedIn.wrapper(run)
            })
            waitForTest {
                measured.with(contextProvider = { account -> Client(account, costs::onRequest) }) exercise {
                    openBoard()
                } verify { board ->
                    assertEquals("Alex's board", board)
                }
            }
            costs
        }
    } verify { visits ->
        assertEquals(1, preparations.size)
        assertEquals(listOf(1, 1), visits.map { it.requests })
        println("Sign-in $preparations")
        visits.forEach { println("Visit ${it.durations}") }
    }
}
```

The outer test waits for each inner mint to finish, including cleanup.
The template wrapper starts the setup clock before asking for the cached
account. Reuse the template and create a fresh reporter for every call.
This keeps a request from one visit out of another visit's count.

## Measure the boundaries you can observe

```kotlin
package costs

import com.zegreatrob.testmints.StandardMintDispatcher
import com.zegreatrob.testmints.async.AsyncMintDispatcher
import com.zegreatrob.testmints.report.MintReporter
import kotlin.time.Duration
import kotlin.time.TimeMark
import kotlin.time.TimeSource

class Costs(private val clock: TimeSource = TimeSource.Monotonic) :
    MintReporter, StandardMintDispatcher, AsyncMintDispatcher {
    override val reporter: MintReporter get() = this
    private lateinit var start: TimeMark
    private var cleanup: TimeMark? = null
    private var exercising = false
    val durations = mutableMapOf<String, Duration>()
    private var observed = 0
    val requests: Int? get() = if ("exercise" in durations) observed else null

    fun beginSetup() { start = clock.markNow() }
    override fun exerciseStart(context: Any) {
        durations["setup"] = start.elapsedNow()
        start = clock.markNow()
        exercising = true
    }

    fun onRequest() {
        if (exercising) observed++
    }

    override fun exerciseFinish() {
        exercising = false
        durations["exercise"] = start.elapsedNow()
    }

    override fun verifyStart(payload: Any?) { start = clock.markNow() }
    override fun verifyFinish() { durations["verify"] = start.elapsedNow() }
    override fun teardownStart() { cleanup = clock.markNow() }

    override fun teardownFinish() {
        cleanup?.let { durations["cleanup"] = it.elapsedNow() }
    }
}
```

- Attach the listener to the per-visit client and detach it in `close()`,
  including on failure. For a shared event source, filter by a reliable
  request owner. This example assumes serial callbacks within each visit.
  Synchronize access if multiple threads deliver events concurrently.
- For standard mints use `costs.testTemplate` with the same wrapper pattern.
  When standard exercise throws, it skips `exerciseFinish` and
  `teardownStart`. The context can still close. Leave both durations and
  the final request count unknown. Async exercise can report a finish
  after waiting for tracked jobs even when exercise failed.
  A finish alone says nothing about the runner's verdict.
- Cleanup runs from teardown start through context close and template
  unwinding. If setup failed there might be no teardown start. To time
  close alone, measure inside the resource's own `close()`.
- Only explicit marks identify shared work. A short setup time alone
  cannot tell you whether a caller reused an account. The reporter has
  no test ID, retry number or runner result. Obtain those from the runner
  before comparing different runs.
