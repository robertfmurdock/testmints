package com.zegreatrob.testmints.plugins

import com.zegreatrob.tools.DeliveryEvidence
import com.zegreatrob.tools.DeliveryState
import com.zegreatrob.tools.PublishedDelivery
import com.zegreatrob.tools.PublishedFile
import com.zegreatrob.tools.PublishedModule
import com.zegreatrob.tools.PublishedOrigin
import java.io.File
import java.net.URI
import java.net.http.HttpClient
import java.net.http.HttpRequest
import java.net.http.HttpResponse
import java.security.MessageDigest
import java.time.Duration
import java.util.zip.ZipEntry
import java.util.zip.ZipOutputStream
import java.util.zip.ZipInputStream

internal fun sha256(bytes: ByteArray) = MessageDigest.getInstance("SHA-256").digest(bytes).toHexString()

private class Payload(override val bytes: ByteArray) : PublishedFile {
    override val digest = sha256(bytes)
}

private class Origin(override val version: String, override val deployed: Set<String>) : PublishedOrigin

private class Module(
    override val archive: Origin,
    override val name: String,
    override val files: Map<String, Payload>,
) : PublishedModule<Origin>

internal interface Registries {
    fun central(files: Map<String, ByteArray>)
    fun digest(path: String): String?
    fun verifyPortal(id: String, present: Boolean)
    fun portal(id: String)
}

internal class ApprovedRelease(archive: File, private val approval: String, private val version: String) {
    private val modules: List<Module>
    private val plugins: Set<String>

    init {
        val bytes = archive.readBytes()
        require(sha256(bytes) == approval) { "Archive differs from approval" }
        val entries = mutableMapOf<String, ByteArray>()
        ZipInputStream(bytes.inputStream()).use { zip ->
            while (true) {
                val entry = zip.nextEntry ?: break
                require(entries.put(entry.name, zip.readBytes()) == null)
            }
        }
        fun rows(name: String) = entries.getValue(name).decodeToString().lines().filter(String::isNotEmpty).map { it.split('\t') }
        val origins = rows("origins.tsv").groupBy({ it.first() }, { it.last() })
            .mapValues { (id, names) -> Origin(id, names.toSet()) }
        modules = rows("files.tsv").groupBy { it[1] }.map { (name, rows) ->
            val origin = origins.getValue(rows.map { it.first() }.distinct().single())
            require(name in origin.deployed)
            val files = rows.flatMap { (_, _, path) -> listOf(path, "$path.asc") }
            Module(origin, name, files.associateWith { Payload(entries.getValue("repository/$it")) })
        }
        require(modules.isNotEmpty())
        plugins = modules.filter { it.origin == version && it.name.endsWith(".gradle.plugin") }
            .mapTo(sortedSetOf()) { it.name.substringBefore(':') }
    }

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

private class HostedRegistries(private val directory: File) : Registries {
    private val client = HttpClient.newHttpClient()

    fun run(vararg args: String) {
        val process = ProcessBuilder("python3", "-B", "gradle/registry.py", directory.absolutePath, *args)
            .inheritIO().start()
        check(process.waitFor() == 0) { "Failed to ${args.first()}. Inspect delivery history before retry." }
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

fun main(args: Array<String>) {
    val (path, version, approval, action) = args
    val directory = File(path)
    val release = ApprovedRelease(directory.resolve("publications.zip"), approval, version)
    val history = directory.resolve("history").readLines().associate {
        val (name, state) = it.split('\t')
        name to DeliveryState.valueOf(state)
    }
    val hosted = HostedRegistries(directory)
    release.deliver(
        hosted, history,
        { name, state -> hosted.run("record", name, state.name) },
        stagingClear = action == "staging-clear",
        clear = if (action == "cleared") args[4] else null,
        accepted = if (action == "accepted") args[4] else null,
        fresh = action == "release",
        paused = args[5].toBooleanStrict(),
    )
}
