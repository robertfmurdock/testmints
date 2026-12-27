package com.zegreatrob.testmints

import com.zegreatrob.testmints.report.MintReporter
import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertIs
import kotlin.test.assertNull

class ReporterFailureTest {
    @Test
    fun whenTeardownStartThrowsAPassingMintStillCleansUpOnce() = setup(object : StandardMintDispatcher {
        val calls = mutableListOf<String>()
        override val reporter = object : MintReporter {
            override fun teardownStart() = throw AssertionError("unexpected log entry")
        }
    }) exercise {
        captureException {
            setup(AutoCloseable { calls += "close" }) exercise {
                "receipt"
            } verifyAnd { receipt ->
                calls += "verify $receipt"
            } teardown {
                calls += "teardown"
            }
        }
    } verify { failure ->
        assertEquals(listOf("verify receipt", "teardown", "close"), calls)
        assertNull(failure)
    }

    @Test
    fun whenTeardownFinishThrowsVerificationAndTeardownFailuresSurvive() = setup(object : StandardMintDispatcher {
        val verificationFailure = AssertionError("missing receipt")
        val cleanupFailure = IllegalStateException("could not delete order")
        override val reporter = object : MintReporter {
            override fun teardownFinish() = error("log unavailable")
        }
    }) exercise {
        captureException {
            setup() exercise {
            } verifyAnd {
                throw verificationFailure
            } teardown {
                throw cleanupFailure
            }
        }
    } verify { failure ->
        assertEquals(
            mapOf("Failure" to verificationFailure, "Teardown exception" to cleanupFailure),
            assertIs<CompoundMintTestException>(failure).exceptions,
        )
    }
}
