package com.zegreatrob.testmints.plugins

import com.zegreatrob.tools.DeliveryEvidence
import com.zegreatrob.tools.DeliveryState
import com.zegreatrob.tools.PublishedDelivery
import com.zegreatrob.tools.PublishedModule
import com.zegreatrob.tools.PublishedOrigin
import com.zegreatrob.tools.archive.recoverSelectiveArchive
import com.zegreatrob.tools.archive.requiredPublications
import groovy.json.JsonSlurper
import java.util.Base64
import java.util.UUID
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
    private val version: String,
) : Registries {
    private val client = HttpClient.newBuilder().followRedirects(HttpClient.Redirect.NORMAL).build()
    private val verified = directory.resolve("verified")
    private val plugins by lazy { verified.inventory().filter { it.plugin && it.advance } }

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
        val username = requireNotNull(System.getenv("SONATYPE_USERNAME"))
        val password = requireNotNull(System.getenv("SONATYPE_PASSWORD"))
        val token = Base64.getEncoder().encodeToString("$username:$password".toByteArray())
        fun post(path: String, vararg args: String) = exec.output(
            "curl", "-q", "-fsS", "--max-time", "300", "-X", "POST", "-H", "@-", *args,
            "https://central.sonatype.com/api/v1/publisher/$path", input = "Authorization: Bearer $token\n",
        )
        val deployment = UUID.fromString(post("upload?publishingType=AUTOMATIC", "-F", "bundle=@${directory.resolve("central.zip")}"))
        println("Inspect Central deployment $deployment")
        repeat(90) {
            val status = JsonSlurper().parseText(post("status?id=$deployment")) as Map<*, *>
            require(status["deploymentId"] == deployment.toString()) { "Unexpected deployment $status" }
            when (status["deploymentState"]) {
                "PUBLISHED" -> return
                "PENDING", "VALIDATING", "PUBLISHING" -> Thread.sleep(10_000)
                else -> error("Central deployment failed: $status")
            }
        }
        error("Inspect deployment $deployment and propagation before retry")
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

    private fun plugin(id: String): List<Payload> {
        val marker = plugins.single { it.coordinate == "$id:$id.gradle.plugin" && it.marker }
        val implementation = plugins.filter { it.project == marker.project && it.publication == "pluginMaven" }
        require(implementation.map { it.coordinate }.distinct().single() == "com.zegreatrob.testmints${marker.project}")
        return implementation + marker
    }

    override fun verifyPortal(id: String, present: Boolean) {
        for (file in plugin(id)) for (path in file.portalFiles) {
            val request = HttpRequest.newBuilder(URI("https://plugins.gradle.org/m2/$path"))
                .timeout(Duration.ofSeconds(60)).build()
            val response = client.send(request, HttpResponse.BodyHandlers.ofByteArray())
            if (!present) {
                require(response.statusCode() == 404) { "Expected missing Portal file $path, got ${response.statusCode()}" }
                continue
            }
            require(response.statusCode() == 200) { "Portal returned ${response.statusCode()} for $path" }
            val local = verified.resolve("repository/$path")
            if (file.marker) {
                val remote = directory.resolve("remote.pom")
                remote.writeBytes(response.body())
                verifyPortalMarker(local, remote)
            } else require(local.readBytes().contentEquals(response.body())) { "Conflicting Portal bytes: $path" }
        }
    }

    override fun portal(id: String) {
        val root = Files.createTempDirectory(directory.toPath(), "plugin").toFile()
        val files = plugin(id)
        for (path in files.flatMap { it.portalFiles }) verified.resolve("repository/$path").copyTo(root.resolve(path))
        exec.exec {
            commandLine(
                "./gradlew", "-p", "plugins", "--no-configuration-cache", "-Pversion=$version",
                "-PapprovedPluginRepository=$root", "-PapprovedPluginId=$id", "${files.first().project}:submitApprovedPlugin",
            )
        }
    }
}

internal fun recoverApprovedRelease(archive: File, version: String, approval: String, destination: File): ApprovedRelease {
    val verified = recoverSelectiveArchive(archive, version, approval, destination)
    return ApprovedRelease(verified.requiredPublications(destination.resolve("repository")), version)
}

fun ExecOperations.distributeMaven(version: String, action: String, plugin: String, paused: Boolean, expected: String?) {
    val directory = Files.createTempDirectory("distribution").toFile()
    try {
        val approval = downloadArchive(directory, version)
        if (action == "verify") return fetchApprovedBaseline(directory, version, approval)
        val commit = releaseCommit(version)
        if (action == "release") {
            require(approval == expected && commit == System.getenv("GITHUB_SHA")) { "Published release changed" }
        }
        val release = recoverApprovedRelease(directory.resolve("publications.zip"), version, approval, directory.resolve("verified"))
        val history = history(version, commit)
        release.deliver(
            HostedRegistries(this, directory, version), history.read(), history::record,
            stagingClear = action == "staging-clear",
            clear = plugin.takeIf { action == "cleared" },
            accepted = plugin.takeIf { action == "accepted" },
            fresh = action == "release",
            paused = paused,
        )
    } finally {
        directory.deleteRecursively()
    }
}
