package com.zegreatrob.testmints.logs

import com.zegreatrob.testmints.StandardMintDispatcher
import com.zegreatrob.testmints.report.MintTimings
import com.zegreatrob.testmints.setup
import java.util.concurrent.CompletableFuture
import java.util.concurrent.TimeUnit
import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertNull
import kotlin.time.Duration.Companion.milliseconds
import kotlin.time.TestTimeSource

class JUnitTimingsTest {
    @Test
    fun setupIncludesTheCostOfConstructingTheContext() = setup(object : StandardMintDispatcher {
        val clock = TestTimeSource()
        override val reporter = JUnitTimings(clock)

        fun openDirectory(): Map<String, String> {
            clock += 10.milliseconds
            return mapOf("Alex" to "alex@example.com")
        }
    }) exercise {
        reporter.startTest()
        setup(openDirectory()) {
            clock += 2.milliseconds
        } exercise {
            get("Alex")
        } verify { address ->
            assertEquals("alex@example.com", address)
        }
        reporter.finishTest()
    } verify { timings ->
        assertEquals(12.milliseconds.inWholeNanoseconds, timings.single().setupNanos)
    }

    @Test
    fun whenAnotherTestThreadCompletesAMintItsTimingsStayWithTheCaller() = setup(object {
        val reporter = JUnitTimings()
        val caller = MintTimings(10, 20, 30, 40)
        val other = MintTimings(5, 6, null, 7)
    }) exercise {
        reporter.startTest()
        val reportToCaller = checkNotNull(reporter.timingSink())
        val otherResults = CompletableFuture.supplyAsync {
            reporter.startTest()
            val reportToOther = checkNotNull(reporter.timingSink())
            reportToCaller(caller)
            reportToOther(other)
            reporter.finishTest()
        }.get(10, TimeUnit.SECONDS)
        reporter.finishTest() to otherResults
    } verify { (callerResults, otherResults) ->
        assertEquals(listOf(caller), callerResults)
        assertEquals(listOf(other), otherResults)
        assertNull(reporter.timingSink())
    }
}
