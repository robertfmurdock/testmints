package com.zegreatrob.testmints.plugins

import com.zegreatrob.testmints.setup
import com.zegreatrob.tools.DeliveryState
import org.junit.Rule
import org.junit.rules.TemporaryFolder
import java.io.File
import java.util.zip.ZipEntry
import java.util.zip.ZipOutputStream
import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertTrue

class DeliveryTest {
    @get:Rule val directory = TemporaryFolder()

    @Test
    fun whenNoPluginIsPendingClearanceCannotStartTheRelease() = setup(release()) exercise {
        attempt(clear = logs)
    } verify {
        assertTrue(it.exceptionOrNull()?.message.orEmpty().contains("pending plugin"))
        assertEquals(emptyList(), uploads)
        assertEquals(emptyList(), submissions)
    }

    @Test
    fun whenMintLogsTimesOutOnlyThatPluginCanBeClearedAndResubmitted() = setup(release()) {
        failAt = logs
        assertEquals("lost response", attempt(fresh = true).exceptionOrNull()?.message)
        assertEquals(listOf(action, logs), submissions)
        assertEquals(advanced.sorted(), uploads.sorted())
        failAt = null
    } exercise {
        val uncertain = attempt()
        val wrongPlugin = attempt(clear = action)
        val absent = attempt(accepted = logs)
        val beforeClearance = submissions.toList()
        attempt(clear = logs).getOrThrow()
        attempt().getOrThrow()
        listOf(uncertain, wrongPlugin, absent).map { it.exceptionOrNull()?.message } to beforeClearance
    } verify { (errors, beforeClearance) ->
        assertTrue(errors[0].orEmpty().contains("pending Portal"))
        assertTrue(errors[1].orEmpty().contains("pending plugin"))
        assertEquals("Portal disagrees", errors[2])
        assertEquals(listOf(action, logs), beforeClearance)
        assertEquals(listOf(action, logs, logs), submissions)
        assertEquals(advanced.sorted(), uploads.sorted())
    }

    @Test
    fun whenMintLogsIsAlreadyAvailableClearanceCannotRepeatIt() = setup(release()) {
        failAt = logs
        assertEquals("lost response", attempt(fresh = true).exceptionOrNull()?.message)
        available.add(logs)
    } exercise {
        val denied = attempt(clear = logs)
        attempt(accepted = logs).getOrThrow()
        attempt().getOrThrow()
        denied
    } verify {
        assertEquals("Portal disagrees", it.exceptionOrNull()?.message)
        assertEquals(listOf(action, logs), submissions)
    }

    @Test
    fun whenCentralAcceptsButLosesTheResponseReconciliationSkipsTheUpload() = setup(release()) {
        failAt = "central"
        assertEquals("lost response", attempt(fresh = true).exceptionOrNull()?.message)
        failAt = null
    } exercise {
        val uncertain = attempt()
        val beforeClearance = submissions.toList()
        attempt(stagingClear = true).getOrThrow()
        uncertain to beforeClearance
    } verify { (uncertain, beforeClearance) ->
        assertEquals(emptyList(), beforeClearance)
        assertTrue(uncertain.exceptionOrNull()?.message.orEmpty().contains("pending Central"))
        assertEquals(advanced.sorted(), uploads.sorted())
        assertEquals(listOf(action, logs), submissions)
    }

    @Test
    fun whenCentralLacksActionReconciliationSendsOnlyItsJarAndSignature() = setup(release()) {
        failAt = "central"
        assertEquals("lost response", attempt(fresh = true).exceptionOrNull()?.message)
        failAt = null
        uploads.clear()
        store.resolve("central/mint/action/2").deleteRecursively()
    } exercise {
        attempt(stagingClear = true).getOrThrow()
    } verify {
        assertEquals(listOf("mint/action/2/action-2.jar", "mint/action/2/action-2.jar.asc"), uploads.sorted())
        assertEquals(listOf(action, logs), submissions)
    }

    @Test
    fun whenCentralServesADifferentSignatureReconciliationStopsBothWriters() = setup(release()) {
        failAt = "central"
        assertEquals("lost response", attempt(fresh = true).exceptionOrNull()?.message)
        uploads.clear()
        store.resolve("central/mint/bom/2").deleteRecursively()
        store.resolve("central/mint/action/2/action-2.jar.asc").writeText("substitution")
    } exercise {
        attempt(stagingClear = true)
    } verify {
        assertTrue(it.exceptionOrNull()?.message.orEmpty().contains("CONFLICT mint:action"))
        assertEquals(emptyList(), uploads)
        assertEquals(emptyList(), submissions)
    }

    @Test
    fun whenOnlyNpmWasRecordedStagingClearSkipsTheVisibleBomAndDeliversTheRestOnce() = setup(release()) {
        statuses["npm"] = DeliveryState.SUCCESS
        advanced.filter { it.startsWith("mint/bom/") }.forEach { path ->
            store.resolve("central/$path").apply { parentFile.mkdirs() }.writeText(path)
        }
    } exercise {
        val automatic = attempt()
        val beforeClearance = statuses.toMap()
        attempt(stagingClear = true).getOrThrow()
        attempt().getOrThrow()
        automatic to beforeClearance
    } verify { (automatic, beforeClearance) ->
        assertTrue(automatic.isFailure)
        assertEquals(mapOf("npm" to DeliveryState.SUCCESS), beforeClearance)
        assertEquals(mapOf(action to beforeClearance, logs to beforeClearance), historyAtAbsenceCheck)
        assertEquals(advanced.filterNot { it.startsWith("mint/bom/") }.sorted(), uploads.sorted())
        assertEquals(listOf(action, logs), submissions)
    }

    @Test
    fun whenOnlyActionIsDeferredStagingClearChecksMintLogsAndDeliversBothOnce() = setup(release()) {
        statuses["Portal/$action"] = DeliveryState.DEFERRED
    } exercise {
        attempt(stagingClear = true).getOrThrow()
        attempt().getOrThrow()
    } verify {
        assertEquals(mapOf(logs to mapOf("Portal/$action" to DeliveryState.DEFERRED)), historyAtAbsenceCheck)
        assertEquals(advanced.sorted(), uploads.sorted())
        assertEquals(listOf(action, logs), submissions)
    }

    @Test
    fun whenInitializationStoppedHalfwayAnAvailableUnrecordedPluginBlocksRecovery() = setup(release()) {
        statuses["Portal/$action"] = DeliveryState.DEFERRED
        available.add(logs)
    } exercise {
        attempt(stagingClear = true)
    } verify {
        assertEquals("Portal disagrees", it.exceptionOrNull()?.message)
        assertEquals(mapOf("Portal/$action" to DeliveryState.DEFERRED), statuses)
        assertEquals(emptyList(), uploads)
        assertEquals(emptyList(), submissions)
    }

    @Test
    fun whenCentralAlreadySucceededStagingClearCannotRecreateLostPortalHistory() =
        lostPluginHistoryAfterSuccess(mapOf("Central" to DeliveryState.SUCCESS, "Portal/mint.action" to DeliveryState.DEFERRED))

    @Test
    fun whenActionAlreadySucceededStagingClearCannotRecreateLostPortalHistory() =
        lostPluginHistoryAfterSuccess(mapOf("Portal/mint.action" to DeliveryState.SUCCESS))

    private fun lostPluginHistoryAfterSuccess(history: Map<String, DeliveryState>) = setup(release()) {
        statuses.putAll(history)
    } exercise {
        attempt(stagingClear = true)
    } verify {
        assertTrue(it.exceptionOrNull()?.message.orEmpty().contains("Missing Portal history"))
        assertEquals(history, statuses)
        assertEquals(emptyList(), uploads)
        assertEquals(emptyList(), submissions)
    }

    @Test
    fun whenCentralHistoryIsMissingRecoveryCannotAssumeAFreshRelease() = setup(release()) {
        failAt = "central"
        assertEquals("lost response", attempt(fresh = true).exceptionOrNull()?.message)
        uploads.clear()
        statuses.remove("Central")
    } exercise {
        attempt()
    } verify {
        assertTrue(it.exceptionOrNull()?.message.orEmpty().contains("Missing Central history"))
        assertEquals(emptyList(), uploads)
        assertEquals(emptyList(), submissions)
    }

    @Test
    fun whenQuotaResumesDeferredDestinationsAreDeliveredOnce() = setup(release()) {
        attempt(fresh = true, paused = true).getOrThrow()
        assertTrue(uploads.isEmpty() && submissions.isEmpty())
    } exercise {
        attempt().getOrThrow()
        attempt().getOrThrow()
    } verify {
        assertEquals(advanced.sorted(), uploads.sorted())
        assertEquals(listOf(action, logs), submissions)
    }

    @Test
    fun whenTheApprovedArchiveIsReplacedNoWriterRuns() = setup(release()) {
        archive.appendText("changed")
    } exercise {
        attempt(fresh = true)
    } verify {
        assertTrue(it.exceptionOrNull()?.message.orEmpty().contains("approval"))
        assertTrue(statuses.isEmpty())
        assertEquals(emptyList(), uploads)
        assertEquals(emptyList(), submissions)
    }

    private fun release() = LocalRegistries(directory.root)

    private class LocalRegistries(val store: File) : Registries {
        val action = "mint.action"
        val logs = "mint.logs"
        val archive = store.resolve("release.zip")
        val statuses = mutableMapOf<String, DeliveryState>()
        val uploads = mutableListOf<String>()
        val submissions = mutableListOf<String>()
        val advanced = mutableListOf<String>()
        var failAt: String? = null
        val approval: String

        init {
            ZipOutputStream(archive.outputStream()).use { zip ->
                fun entry(name: String, value: String) {
                    zip.putNextEntry(ZipEntry(name))
                    zip.write(value.toByteArray())
                    zip.closeEntry()
                }
                val index = StringBuilder()
                fun module(version: String, name: String, extension: String) {
                    val (group, artifact) = name.split(':')
                    val path = "${group.replace('.', '/')}/$artifact/$version/$artifact-$version.$extension"
                    index.appendLine("$version\t$name\t$path")
                    for (file in listOf(path, "$path.asc")) {
                        entry("repository/$file", file)
                        if (version == "2") advanced.add(file)
                    }
                }
                module("1", "mint:standard", "jar")
                module("2", "mint:bom", "pom")
                for (id in listOf(action, logs)) {
                    module("2", "$id:$id.gradle.plugin", "pom")
                    module("2", "mint:${id.substringAfter('.')}", "jar")
                }
                entry("files.tsv", index.toString())
                entry("origins.tsv", "1\tmint:standard\n1\tmint:bom\n" +
                    index.lines().filter { it.startsWith("2\t") }.joinToString("") { it.substringBeforeLast('\t') + "\n" })
            }
            approval = sha256(archive.readBytes())
        }

        fun attempt(
            clear: String? = null,
            stagingClear: Boolean = false,
            accepted: String? = null,
            fresh: Boolean = false,
            paused: Boolean = false,
        ) = runCatching {
            val checkout = store.resolve("checkout").apply { check(mkdir()) }
            try {
                val release = ApprovedRelease(archive.copyTo(checkout.resolve("release.zip")), approval, "2")
                release.deliver(this, statuses.toMap(), statuses::put, stagingClear, clear, accepted, fresh, paused)
            } finally {
                checkout.deleteRecursively()
            }
        }

        override fun central(files: Map<String, ByteArray>) {
            assertTrue(files.isNotEmpty(), "Do not create an empty Central deployment")
            assertEquals(DeliveryState.PENDING, statuses["Central"])
            uploads.addAll(files.keys)
            files.forEach { (path, bytes) ->
                check(bytes.contentEquals(path.toByteArray()))
                store.resolve("central/$path").apply { parentFile.mkdirs() }.writeBytes(bytes)
            }
            if (failAt == "central") error("lost response")
        }

        override fun digest(path: String) = store.resolve("central/$path").takeIf { it.isFile }?.readBytes()?.let(::sha256)

        override fun verifyPortal(id: String, present: Boolean) {
            if (!present) historyAtAbsenceCheck[id] = statuses.toMap()
            check((id in available) == present) { "Portal disagrees" }
        }

        val historyAtAbsenceCheck = mutableMapOf<String, Map<String, DeliveryState>>()
        val available = mutableSetOf<String>()

        override fun portal(id: String) {
            assertEquals(DeliveryState.PENDING, statuses["Portal/$id"])
            submissions.add(id)
            if (failAt == id) error("lost response")
            available.add(id)
        }
    }
}
