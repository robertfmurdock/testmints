package com.zegreatrob.testmints.plugins

import com.zegreatrob.tools.DeliveryEvidence
import com.zegreatrob.tools.DeliveryState
import com.zegreatrob.tools.PublishedDelivery
import com.zegreatrob.tools.PublishedModule
import com.zegreatrob.tools.PublishedOrigin
import com.zegreatrob.tools.archive.recoverSelectiveArchive
import com.zegreatrob.tools.archive.requiredPublications
import org.gradle.process.ExecOperations
import java.io.File
import java.net.URI
import java.net.http.HttpClient
import java.net.http.HttpRequest
import java.net.http.HttpResponse
import java.nio.file.Files
import java.security.MessageDigest
import java.time.Duration
import java.util.zip.ZipEntry
import java.util.zip.ZipOutputStream

internal fun sha256(bytes: ByteArray) = MessageDigest.getInstance("SHA-256").digest(bytes).toHexString()

internal interface Registries {
    fun central(files: Map<String, ByteArray>)
    fun digest(path: String): String?
    fun verifyPortal(id: String, present: Boolean)
    fun portal(id: String)
}

internal class ApprovedRelease(
    private val modules: List<PublishedModule<PublishedOrigin>>,
    private val version: String,
) {
    private val plugins = modules.filter { it.origin == version && it.name.endsWith(".gradle.plugin") }
        .mapTo(sortedSetOf()) { it.name.substringBefore(':') }

    fun deliver(
        registries: Registries,
        history: Map<String, DeliveryState>,
        persist: (String, DeliveryState) -> Unit,
        stagingClear: Boolean = false,
        clear: String? = null,
        accepted: String? = null,
        fresh: Boolean = false,
        paused: Boolean = false,
    ) {
        val current = modules.filter { it.origin == version }
        val central = history["Central"]
        val states = plugins.mapNotNull { id -> history["Portal/$id"]?.let { id to it } }.toMap().toMutableMap()
        fun record(id: String, state: DeliveryState) {
            persist("Portal/$id", state)
            states[id] = state
        }
        // All plugins are marked deferred before the first Central attempt.
        val missing = plugins - states.keys
        if (fresh) {
            missing.forEach { record(it, DeliveryState.DEFERRED) }
            if (paused && current.isNotEmpty() && central == null) persist("Central", DeliveryState.DEFERRED)
        } else if (!paused && stagingClear && central == null && states.values.all { it == DeliveryState.DEFERRED }) {
            missing.forEach { registries.verifyPortal(it, present = false) }
            missing.forEach { record(it, DeliveryState.DEFERRED) }
        }
        if (paused) return
        require(clear == null || accepted == null)
        (clear ?: accepted)?.let { id ->
            require(id in plugins && states[id] == DeliveryState.PENDING) { "Expected a pending plugin: $id" }
            registries.verifyPortal(id, accepted != null)
            record(id, if (clear != null) DeliveryState.CLEARED else DeliveryState.SUCCESS)
        }
        val portal = PublishedDelivery.portal(plugins, DeliveryEvidence(null, states), false)
        // Retained origins were verified at preparation. Reconciliation targets this release only.
        if (current.isNotEmpty() && central != DeliveryState.SUCCESS) {
            val plan = PublishedDelivery.central(
                current, false, version.takeIf { fresh }, stagingClear,
                { DeliveryEvidence(central, emptyMap()) },
                registries::digest,
            ) { origin, item, state ->
                require(item == null && origin.version == version)
                persist("Central", state)
            }
            if (plan.files.isNotEmpty()) registries.central(plan.files)
            plan.released()
        }
        for (id in portal.due) {
            portal.begin(id, ::record)
            registries.portal(id)
            portal.accepted(id)
        }
    }
}

private class HostedRegistries(
    private val exec: ExecOperations,
    private val directory: File,
    private val variables: Map<String, String>,
) : Registries {
    private val client = HttpClient.newHttpClient()

    fun run(vararg args: String) {
        exec.exec {
            environment(variables)
            commandLine("python3", "-B", "gradle/registry.py", directory, *args)
        }
    }

    override fun central(files: Map<String, ByteArray>) {
        ZipOutputStream(directory.resolve("central.zip").outputStream()).use { zip ->
            fun add(path: String, bytes: ByteArray) {
                zip.putNextEntry(ZipEntry(path))
                zip.write(bytes)
                zip.closeEntry()
            }
            files.forEach { (path, bytes) ->
                add(path, bytes)
                if (!path.endsWith(".asc")) {
                    for (algorithm in listOf("MD5", "SHA-1", "SHA-256", "SHA-512")) {
                        val hash = MessageDigest.getInstance(algorithm).digest(bytes).toHexString()
                        add(path + "." + algorithm.lowercase().replace("-", ""), hash.toByteArray())
                    }
                }
            }
        }
        run("central")
    }

    override fun digest(path: String): String? {
        val request = HttpRequest.newBuilder(URI("https://repo.maven.apache.org/maven2/$path"))
            .timeout(Duration.ofSeconds(60)).build()
        val response = client.send(request, HttpResponse.BodyHandlers.ofByteArray())
        return when (response.statusCode()) {
            404 -> null
            200 -> sha256(response.body())
            else -> error("Central returned ${response.statusCode()} for $path")
        }
    }

    override fun verifyPortal(id: String, present: Boolean) = run(if (present) "present" else "absent", id)
    override fun portal(id: String) = run("portal", id)
}

internal fun recoverApprovedRelease(archive: File, version: String, approval: String, destination: File): ApprovedRelease {
    val verified = recoverSelectiveArchive(archive, version, approval, destination)
    return ApprovedRelease(verified.requiredPublications(destination.resolve("repository")), version)
}

fun ExecOperations.distributeMaven(version: String, action: String, plugin: String, paused: Boolean, expected: String?) {
    val directory = Files.createTempDirectory("distribution").toFile()
    try {
        val operation = if (action == "verify") "verify" else "download"
        exec { commandLine("python3", "-B", "gradle/publication_release.py", operation, version, directory) }
        if (action == "verify") return
        exec {
            environment("RELEASE_VERSION", version)
            commandLine("python3", "-B", "gradle/registry.py", directory, "history")
        }
        deliver(directory, version, action, plugin, paused, expected)
    } finally {
        directory.deleteRecursively()
    }
}

private fun ExecOperations.deliver(directory: File, version: String, action: String, plugin: String, paused: Boolean, expected: String?) {
    val approval = directory.resolve("approval").readText()
    val sha = directory.resolve("commit").readText()
    if (action == "release") {
        require(approval == expected && sha == System.getenv("GITHUB_SHA")) { "Published release changed" }
    }
    val release = recoverApprovedRelease(directory.resolve("publications.zip"), version, approval, directory.resolve("verified"))
    val history = directory.resolve("history").readLines().associate {
        val (name, state) = it.split('\t')
        name to DeliveryState.valueOf(state)
    }
    val hosted = HostedRegistries(
        this,
        directory,
        mapOf("PUBLICATION_APPROVAL" to approval, "RELEASE_SHA" to sha, "RELEASE_VERSION" to version),
    )
    release.deliver(
        hosted, history,
        { name, state -> hosted.run("record", name, state.name) },
        stagingClear = action == "staging-clear",
        clear = plugin.takeIf { action == "cleared" },
        accepted = plugin.takeIf { action == "accepted" },
        fresh = action == "release",
        paused = paused,
    )
}
