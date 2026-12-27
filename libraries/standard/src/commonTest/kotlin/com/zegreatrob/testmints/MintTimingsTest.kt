package com.zegreatrob.testmints

import com.zegreatrob.testmints.report.MintTimingReporter
import com.zegreatrob.testmints.report.MintTimings
import com.zegreatrob.testmints.report.isolatingFailures
import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertSame
import kotlin.time.Duration.Companion.nanoseconds
import kotlin.time.TestTimeSource

class MintTimingsTest {
    @Test
    fun setupStartsAtTestEntryAndCleanupEndsAfterTemplateTeardown() = setup(TimedSuite()) exercise {
        clock += 100.nanoseconds
        val template = testTemplate(
            sharedSetup = { clock += 10.nanoseconds },
            sharedTeardown = { _: Unit -> clock += 70.nanoseconds },
        )
        template(contextProvider = {
            clock += 2.nanoseconds
            AutoCloseable { clock += 6.nanoseconds }
        }) exercise {
            clock += 30.nanoseconds
        } verifyAnd {
            clock += 40.nanoseconds
        } teardown {
            clock += 5.nanoseconds
        }
    } verify {
        assertEquals(listOf(MintTimings(setupNanos = 112, exerciseNanos = 30, verifyNanos = 40, cleanupNanos = 81)), timings)
    }

    @Test
    fun aFailedExerciseHasTimeForCloseAndNoneForVerification() = setup(TimedSuite()) exercise {
        captureException {
            setup(AutoCloseable { clock += 7.nanoseconds }) exercise {
                clock += 3.nanoseconds
                error("offline")
            } verify {}
        }
    } verify { failure ->
        assertEquals("offline", failure?.message)
        assertEquals(listOf(MintTimings(0, 3, null, 7)), timings)
    }

    @Test
    fun aFailedContextProviderLeavesTemplateCleanupOutOfSetupTime() = setup(TimedSuite()) exercise {
        val template = testTemplate(
            sharedSetup = {},
            sharedTeardown = { _: Unit -> clock += 7.nanoseconds },
        )
        captureException {
            template(contextProvider = { _: Unit ->
                clock += 3.nanoseconds
                error("offline")
            }) exercise {} verify {}
        }
    } verify { failure ->
        assertEquals("offline", failure?.message)
        assertEquals(listOf(MintTimings(3, null, null, 7)), timings)
    }

    @Test
    fun aWrapperRunningTwoBodiesDoesNotReportThemAsOneMint() = setup(TimedSuite()) exercise {
        val visits = mutableListOf<String>()
        val twice = testTemplate<String>(wrapper = { run ->
            run("first")
            run("second")
        })
        twice() exercise {
            clock += 1.nanoseconds
            visits += this
        } verify {}
        visits
    } verify { visits ->
        assertEquals(listOf("first", "second"), visits)
        assertEquals(emptyList(), timings)
    }

    @Test
    fun aFailedTimingWriteLeavesTheOriginalVerdictIntact() = setup(object : StandardMintDispatcher {
        val assertion = AssertionError("missing receipt")
        val diskFull = IllegalStateException("disk full")
        val diagnostics = mutableListOf<Throwable>()
        override val reporter = object : MintTimingReporter {
            override fun timingSink(): (MintTimings) -> Unit = { throw diskFull }
        }.isolatingFailures { _, cause -> diagnostics += cause }
    }) exercise {
        captureException { setup() exercise {} verify { throw assertion } }
    } verify { failure ->
        assertSame(assertion, failure)
        assertEquals(listOf<Throwable>(diskFull), diagnostics)
    }

    private class TimedSuite : StandardMintDispatcher {
        val clock = TestTimeSource()
        val timings = mutableListOf<MintTimings>()
        override val reporter = object : MintTimingReporter {
            private val testEntry = clock.markNow()
            override fun setupStart() = testEntry
            override fun timingSink(): (MintTimings) -> Unit = { timings += it }
        }
    }
}
