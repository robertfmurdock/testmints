package com.zegreatrob.testmints.async

import com.zegreatrob.testmints.captureException
import com.zegreatrob.testmints.report.MintTimingReporter
import com.zegreatrob.testmints.report.MintTimings
import kotlinx.coroutines.launch
import kotlinx.coroutines.yield
import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.time.Duration.Companion.nanoseconds
import kotlin.time.TestTimeSource

class MintTimingsTest {
    @Test
    fun exerciseIncludesTrackedWorkBeforeVerification() = asyncSetup(TimedSuite()) exercise {
        waitForTest {
            asyncSetup(object : ScopeMint() {}) {
                clock += 2.nanoseconds
            } exercise {
                exerciseScope.launch {
                    yield()
                    clock += 3.nanoseconds
                }
            } verify {
                clock += 5.nanoseconds
            }
        }
    } verify {
        assertEquals(listOf(MintTimings(setupNanos = 2, exerciseNanos = 3, verifyNanos = 5, cleanupNanos = 0)), timings)
    }

    @Test
    fun aFailedExerciseHasTimeForTeardownAndCloseButNoneForVerification() = asyncSetup(TimedSuite()) exercise {
        captureException {
            waitForTest {
                asyncSetup(AutoCloseable { clock += 7.nanoseconds }) exercise {
                    clock += 3.nanoseconds
                    error("offline")
                } verifyAnd {} teardown {
                    clock += 5.nanoseconds
                }
            }
        }
    } verify { failure ->
        assertEquals("offline", failure?.message)
        assertEquals(listOf(MintTimings(0, 3, null, 12)), timings)
    }

    private class TimedSuite : AsyncMintDispatcher {
        val clock = TestTimeSource()
        val timings = mutableListOf<MintTimings>()
        override val reporter = object : MintTimingReporter {
            override fun setupStart() = clock.markNow()
            override fun timingSink(): (MintTimings) -> Unit = { timings += it }
        }
    }
}
