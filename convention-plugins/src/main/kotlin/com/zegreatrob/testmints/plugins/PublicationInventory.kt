package com.zegreatrob.testmints.plugins

import com.zegreatrob.tools.selectiveComparisonVersion
import org.gradle.process.ExecOperations
import java.io.File
import java.nio.file.Files
import java.nio.file.StandardCopyOption
import java.util.concurrent.Executors

internal data class Payload(
    val path: String,
    val coordinate: String,
    val project: String,
    val publication: String,
    val plugin: Boolean,
    val advance: Boolean,
    val uniformDigest: String?,
) {
    val marker = ".gradle.plugin/" in path && path.endsWith(".pom")
    val portalFiles get() = if (marker) listOf(path) else listOf(path, "$path.asc")
}

internal fun File.inventory(): List<Payload> {
    val record = resolve("release.record")
    // Fingerprint checks the checksum, assignments, owners and complete producer manifests.
    val producers = setOf("plugins", "libraries")
    producers.forEach { record.selectiveComparisonVersion(it) }
    val sections = record.readText().trimEnd('\n').split("\n\n")
    val plan = sections.first().lines()
    val assignments = plan.drop(3).map { it.split('\t') }.associateBy { it.first() }
    require(sections.drop(1).map { it.substringBefore('\n') }.toSet() == producers)
    val files = sections.drop(1).flatMap { section ->
        section.lines().drop(2).map { line ->
            val fields = line.split('\t')
            val (build, project, publication, group, artifact) = fields
            val (comparison, extension, classifier, _, hash) = fields.drop(5)
            val coordinate = "$group:$artifact"
            val (_, version, action, reason) = assignments.getValue(coordinate)
            val suffix = if (classifier.isBlank()) "" else "-$classifier"
            val path = "${group.replace('.', '/')}/$artifact/$version/$artifact-$version$suffix.$extension"
            require(path.split('/').all { it.matches(Regex("""[\w-][\w.+-]*""")) }) { "Invalid publication path $path" }
            val uniform = reason == "uniform release" && version == comparison && version == plan[1]
            Payload(path, coordinate, project, publication, build == ":plugins", action == "advance", hash.takeIf { uniform })
        }
    }
    require(files.distinctBy { it.path }.size == files.size) { "Duplicate publication path" }
    return files
}

private fun File.payload(path: String) = resolve(path).also {
    require(it.canonicalFile == canonicalFile.resolve(path)) { "Unexpected link $it" }
}

class PublicationInventory(private val exec: ExecOperations, private val baseline: File, private val keyring: File) {
    private val repository = baseline.resolve("repository")
    private val portal = baseline.resolve("portal")
    private val files = baseline.inventory()

    private fun signed(root: File, path: String): String {
        val file = root.payload(path)
        val errors = java.io.ByteArrayOutputStream()
        val result = exec.exec {
            commandLine("gpgv", "--keyring", keyring.absoluteFile, root.payload("$path.asc"), file)
            errorOutput = errors
            isIgnoreExitValue = true
        }
        require(result.exitValue == 0) { "Missing or untrusted signature for $file: $errors" }
        return sha256(file.readBytes())
    }

    private fun eachFile(action: (Payload) -> Unit) {
        val workers = Executors.newFixedThreadPool(4)
        try {
            workers.invokeAll(files.map { file -> java.util.concurrent.Callable { action(file) } }).forEach { it.get() }
        } finally {
            workers.shutdownNow()
        }
    }

    fun fetch() {
        require(!repository.exists() && !portal.exists()) { "Use a fresh baseline directory" }
        val scratch = Files.createTempDirectory(baseline.toPath(), "fetch").toFile()
        try {
            fun download(name: String, url: String, path: String) {
                val output = scratch.resolve("$name/$path")
                output.parentFile.mkdirs()
                exec.exec {
                    commandLine("curl", "-q", "--proto", "=https", "-fsSL", "--max-time", "60", "--retry", "2", "-o", output, url + path)
                }
            }
            eachFile { file ->
                for (path in listOf(file.path, "${file.path}.asc")) download("repository", "https://repo.maven.apache.org/maven2/", path)
                if (file.plugin) file.portalFiles.forEach { download("portal", "https://plugins.gradle.org/m2/", it) }
            }
            verify(scratch)
            for (name in listOf("repository", "portal")) Files.move(scratch.resolve(name).toPath(), baseline.resolve(name).toPath())
        } finally {
            scratch.deleteRecursively()
        }
    }

    private fun expectedHashes(): Map<String, String> {
        if (files.all { it.uniformDigest != null }) return files.associate { it.path to requireNotNull(it.uniformDigest) }
        val rows = baseline.resolve("staged.sha256").readLines()
        require(rows.first() == recordHash(baseline)) { "Wrong record for staged hashes" }
        val hashes = rows.drop(1).associate { it.substringAfter("  ") to it.substringBefore("  ") }
        require(hashes.size == rows.size - 1 && hashes.keys == files.map { it.path }.toSet()) { "Delivery inventory differs from release record" }
        return hashes
    }

    fun verify(directory: File = baseline): Map<String, String> {
        val central = directory.resolve("repository")
        val plugins = directory.resolve("portal")
        require(central.canonicalFile != plugins.canonicalFile)
        val expected = expectedHashes()
        eachFile { file ->
            val path = file.path
            val digest = signed(central, path)
            require(expected[path] == digest) { "Central payload differs from approved bytes: $path" }
            if (file.marker && file.plugin) verifyPortalMarker(central.payload(path), plugins.payload(path))
            else if (file.plugin) require(signed(plugins, path) == digest) { "Portal payload differs from Central: $path" }
        }
        println("Verified ${files.size} signed Central payloads and corresponding Portal publications")
        return expected
    }

    fun review(stage: File) {
        val target = stage.resolve("staged.sha256")
        Files.deleteIfExists(target.toPath())
        val previous = verify()
        val pending = stage.resolve("staged.sha256.tmp")
        pending.printWriter().use { writer ->
            writer.println(recordHash(stage))
            for (file in stage.inventory().sortedBy { it.path }) {
                val path = file.path
                val hash = if (file.advance) {
                    require(path !in previous) { "Would overwrite $path" }
                    signed(repository, path)
                } else previous.getValue(path)
                writer.println("$hash  $path")
            }
            check(!writer.checkError())
        }
        Files.move(pending.toPath(), target.toPath(), StandardCopyOption.ATOMIC_MOVE)
    }

    private fun recordHash(root: File) = sha256(root.resolve("release.record").readBytes()) + "  release.record"
}
