package com.zegreatrob.testmints.plugins

import org.gradle.api.DefaultTask
import org.gradle.api.GradleException
import org.gradle.api.provider.Property
import org.gradle.api.tasks.Internal
import org.gradle.api.tasks.TaskAction
import java.nio.file.Files
import java.nio.file.attribute.PosixFilePermissions
import java.util.concurrent.TimeUnit
import java.util.concurrent.FutureTask

abstract class ValidatePublicationSigningKey : DefaultTask() {
    @get:Internal
    abstract val armoredKey: Property<String>

    @TaskAction
    fun validate() {
        val key = armoredKey.orNull ?: return
        val gpgHome = Files.createTempDirectory("testmints-gpg-")
        var process: Process? = null
        try {
            Files.setPosixFilePermissions(gpgHome, PosixFilePermissions.fromString("rwx------"))
            val output = gpgHome.resolve("metadata").toFile()
            val errors = gpgHome.resolve("errors").toFile()
            process = ProcessBuilder(
                "gpg", "--homedir", gpgHome.toString(), "--batch", "--no-autostart",
                "--with-colons", "--import-options", "show-only", "--dry-run", "--import",
            ).redirectOutput(output).redirectError(errors).start()
            val runningProcess = process
            val writer = FutureTask {
                runningProcess.outputStream.bufferedWriter().use { it.write(key) }
            }
            Thread.startVirtualThread(writer)
            if (!process.waitFor(30, TimeUnit.SECONDS)) {
                throw GradleException("Timed out inspecting the OpenPGP publication signing key")
            }
            writer.get(1, TimeUnit.SECONDS)
            if (process.exitValue() != 0) {
                throw GradleException("Could not inspect the OpenPGP publication signing key: ${errors.readText()}")
            }
            val primaryKey = output.readLines().firstOrNull { it.startsWith("sec:") }
                ?: throw GradleException("The OpenPGP publication signing key has no primary secret key")
            val expiryField = primaryKey.split(':').getOrNull(6)
                ?: throw GradleException("Missing OpenPGP signing key expiry field")
            val expiry = if (expiryField.isEmpty()) 0 else expiryField.toLongOrNull()
                ?: throw GradleException("Invalid OpenPGP signing key expiry field")
            if (expiry < 0) {
                throw GradleException("Invalid OpenPGP signing key expiry field")
            }
            if (expiry > 0 && expiry <= System.currentTimeMillis() / 1000) {
                throw GradleException("The OpenPGP publication signing key has expired. Renew or replace it before publishing.")
            }
        } finally {
            process?.destroyForcibly()?.waitFor()
            gpgHome.toFile().deleteRecursively()
        }
    }
}
