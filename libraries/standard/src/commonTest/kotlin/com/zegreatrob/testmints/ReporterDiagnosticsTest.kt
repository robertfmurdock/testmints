package com.zegreatrob.testmints

import com.zegreatrob.testmints.report.MintReporter
import com.zegreatrob.testmints.report.isolatingFailures
import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertSame

class ReporterDiagnosticsTest {
    @Test
    fun whenAnIsolatedReporterIsRedirectedTheNewHandlerGetsEachCallbackAndCause() = setup(object : StandardMintDispatcher {
        val connectionFailure = IllegalStateException("log unavailable")
        val encodingFailure = IllegalArgumentException("unknown result format")
        val previousDiagnostics = mutableListOf<String>()
        val logger = object : MintReporter {
            override fun exerciseStart(context: Any) = throw connectionFailure
            override fun verifyStart(payload: Any?) = throw encodingFailure
        }.isolatingFailures { callback, _ -> previousDiagnostics += callback }

        val diagnostics = mutableListOf<Pair<String, Throwable>>()
        override val reporter = logger.isolatingFailures { callback, cause -> diagnostics += callback to cause }
    }) exercise {
        setup() exercise { "receipt" } verify { receipt -> assertEquals("receipt", receipt) }
    } verify {
        assertEquals(emptyList(), previousDiagnostics)
        assertEquals(
            listOf<Pair<String, Throwable>>("exerciseStart" to connectionFailure, "verifyStart" to encodingFailure),
            diagnostics,
        )
    }

    @Test
    fun whenTheDiagnosticDestinationAlsoThrowsVerificationCanStillFail() = setup(object : StandardMintDispatcher {
        val verificationFailure = AssertionError("missing receipt")
        val attempted = mutableListOf<String>()
        override val reporter = object : MintReporter {
            override fun verifyStart(payload: Any?) = error("log unavailable")
        }.isolatingFailures { callback, _ ->
            attempted += callback
            error("diagnostic file full")
        }
    }) exercise {
        captureException {
            setup() exercise {} verify { throw verificationFailure }
        }
    } verify { failure ->
        assertEquals(listOf("verifyStart"), attempted)
        assertSame(verificationFailure, failure)
    }
}
