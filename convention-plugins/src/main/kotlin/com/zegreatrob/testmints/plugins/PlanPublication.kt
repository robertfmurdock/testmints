package com.zegreatrob.testmints.plugins

import org.gradle.api.DefaultTask
import org.gradle.api.file.DirectoryProperty
import org.gradle.api.file.RegularFileProperty
import org.gradle.api.provider.Property
import org.gradle.api.tasks.Input
import org.gradle.api.tasks.InputDirectory
import org.gradle.api.tasks.OutputFile
import org.gradle.api.tasks.TaskAction
import org.gradle.process.ExecOperations
import org.gradle.work.DisableCachingByDefault
import java.io.File
import java.nio.file.Files
import java.nio.file.StandardCopyOption
import java.util.Base64
import javax.inject.Inject

@DisableCachingByDefault(because = "Consults live release history and stages signed publications")
abstract class PlanPublication : DefaultTask() {
    @get:Input abstract val candidate: Property<String>
    @get:Input abstract val offline: Property<Boolean>
    @get:InputDirectory abstract val baseline: DirectoryProperty
    @get:OutputFile abstract val archive: RegularFileProperty
    @get:OutputFile abstract val receipt: RegularFileProperty
    @get:Inject abstract val operations: ExecOperations

    init {
        outputs.upToDateWhen { false }
    }

    @TaskAction
    fun plan() {
        val directory = baseline.get().asFile
        val (previous, _, comparison) = directory.resolve("comparison").readLines()
        val version = candidate.get()
        val base = version.removeSuffix("-SNAPSHOT")
        val stable = Regex("""\d+\.\d+\.\d+""")
        require(base.matches(stable) && comparison.matches(stable) && previous.matches(stable))
        val rehearsal = version != base
        val prospective = if (rehearsal && base == previous) {
            base.substringBeforeLast('.') + "." + (base.substringAfterLast('.').toInt() + 1)
        } else base
        val proof = receipt.get().asFile
        Files.deleteIfExists(proof.toPath())
        val keyring = directory.resolve("release.gpg")
        val home = Files.createTempDirectory("rehearse").toFile()
        try {
            val ring = if (rehearsal) home.resolve("rehearsal.gpg") else keyring
            val key = if (rehearsal) rehearsalKey(home, keyring, ring) else null
            fun runFingerprint(task: String, option: String) {
                operations.exec {
                    commandLine(
                        "./gradlew", "--no-configuration-cache", "-Pversion=$comparison",
                        "-PpublicationBaseline=$directory", "-PpublicationBuild", task, option,
                    )
                    if (offline.get()) args("--offline")
                    if (key != null) {
                        environment("ORG_GRADLE_PROJECT_signingKey", key)
                        environment("ORG_GRADLE_PROJECT_signingPassword", "")
                    }
                }
            }
            // Fingerprint reads the plan during configuration of the second build.
            runFingerprint(":planSelectivePublication", "--candidate=$prospective")
            runFingerprint(":stageSelectivePublication", "-PselectiveKeyring=$ring")
            val target = archive.get().asFile
            if (rehearsal) {
                target.parentFile.mkdirs()
                val sealed = target.parentFile.parentFile.resolve("publications.zip")
                Files.move(sealed.toPath(), target.toPath(), StandardCopyOption.REPLACE_EXISTING)
            }
            proof.writeText("$version\n${sha256(target.readBytes())}\n")
        } finally {
            home.deleteRecursively()
        }
    }

    private fun rehearsalKey(home: File, trusted: File, ring: File): String {
        fun gpg(vararg args: String) = operations.output("gpg", "--homedir", home, "--batch", *args)
        gpg("--pinentry-mode", "loopback", "--passphrase", "", "--quick-generate-key", "TestMints rehearsal", "rsa2048", "sign", "1d")
        gpg("--output", ring.absolutePath, "--export")
        ring.appendBytes(trusted.readBytes())
        return Base64.getEncoder().encodeToString(gpg("--armor", "--export-secret-keys").toByteArray())
    }
}

fun verifiedDigest(archive: File, receipt: File, version: String): String {
    val digest = sha256(archive.readBytes())
    require(receipt.readLines() == listOf(version, digest)) { "Expected reviewed publications.zip for $version" }
    return digest
}
