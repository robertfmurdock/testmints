package com.zegreatrob.testmints.plugins

import com.zegreatrob.testmints.setup
import com.zegreatrob.tools.DeliveryState
import groovy.json.JsonOutput
import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertFailsWith

class ReleaseHistoryTest {
    private val commands = mutableListOf<List<String>>()

    @Test
    fun whenANewAttemptFollowsClearanceTheNewestStatusWinsAcrossPages() = setup(
        ReleaseHistory("test/mints", "1.0.1", "original") {
            commands.add(it)
            """[
                [{"context":"distribution/1.0.10/Central","state":"failure"},
                 {"context":"distribution/1.0.1/npm","state":"failure"},
                 {"context":"distribution/1.0.1/Portal/logs","state":"pending"}],
                [{"context":"distribution/1.0.1/Portal/logs","state":"pending","description":"Tools Portal retry cleared"},
                 {"context":"distribution/1.0.1/Portal/action","state":"pending","description":"Tools Portal retry cleared"},
                 {"context":"distribution/1.0.1/Central","state":"success"}]
            ]"""
        },
    ) exercise {
        read()
    } verify {
        assertEquals(listOf("--paginate", "--slurp", "repos/test/mints/commits/original/statuses?per_page=100"), commands.single())
        assertEquals(
            mapOf(
                "Central" to DeliveryState.SUCCESS, "npm" to DeliveryState.FAILED,
                "Portal/logs" to DeliveryState.PENDING, "Portal/action" to DeliveryState.CLEARED,
            ),
            it,
        )
    }

    @Test
    fun whenGitHubCannotReturnAllPagesRecoveryStops() = setup(
        ReleaseHistory("test/mints", "1.0.1", "original") { error("page two unavailable") },
    ) exercise {
        assertFailsWith<IllegalStateException> { read() }
    } verify {
        assertEquals("page two unavailable", it.message)
    }

    @Test
    fun whenGitHubOmitsTheStatusPageItCannotBeMistakenForAnEmptyHistory() = setup(
        ReleaseHistory("test/mints", "1.0.1", "original") { "[]" },
    ) exercise {
        val empty = ReleaseHistory("test/mints", "1.0.1", "original") { "[[]]" }
        assertFailsWith<IllegalArgumentException> { read() } to empty.read()
    } verify { (missing, empty) ->
        assertEquals("Incomplete commit status history", missing.message)
        assertEquals(emptyMap(), empty)
    }

    @Test
    fun whenCentralIsDeferredTheNextRunnerCanDistinguishItFromAnInterruptedAttempt() = setup(
        ReleaseHistory("test/mints", "1.0.1", "original") { commands.add(it); "" },
    ) exercise {
        record("Central", DeliveryState.DEFERRED)
        val status = commands.single().filter { '=' in it }.associate { it.substringBefore('=') to it.substringAfter('=') }
        fun nextRunner(row: Map<String, String>) =
            ReleaseHistory("test/mints", "1.0.1", "original") { JsonOutput.toJson(listOf(listOf(row))) }.read()
        val otherDescriptions = listOf(status - "description", status + ("description" to "Tools Portal retry cleared"))
        Triple(status, nextRunner(status), otherDescriptions.map(::nextRunner))
    } verify { (status, history, interrupted) ->
        assertEquals("pending", status["state"])
        assertEquals("Awaiting first submission", status["description"])
        assertEquals(mapOf("Central" to DeliveryState.DEFERRED), history)
        interrupted.forEach { assertEquals(mapOf("Central" to DeliveryState.PENDING), it) }
    }

    @Test
    fun whenOnePluginIsClearedThePendingStatusIdentifiesItsReleaseAndCommit() = setup(
        ReleaseHistory("test/mints", "1.0.1", "original") { commands.add(it); "" },
    ) exercise {
        record("Portal/logs", DeliveryState.CLEARED)
    } verify {
        assertEquals(
            listOf(
                "repos/test/mints/statuses/original", "--silent", "-f", "context=distribution/1.0.1/Portal/logs",
                "-f", "description=Tools Portal retry cleared", "-f", "state=pending",
            ),
            commands.single(),
        )
    }
}
