package com.zegreatrob.testmints.plugins

import org.gradle.api.DefaultTask
import org.gradle.api.GradleException
import org.gradle.api.provider.Property
import org.gradle.api.tasks.Internal
import org.gradle.api.tasks.TaskAction

abstract class ValidatePublicationSigningKey : DefaultTask() {
    @get:Internal
    abstract val armoredKey: Property<String>

    @TaskAction
    fun validate() {
        val key = armoredKey.orNull ?: return
        val gpgHome = temporaryDir.resolve("gnupg-home")
        if (!gpgHome.mkdirs() && !gpgHome.isDirectory) {
            throw GradleException("Could not create a temporary GnuPG home to inspect the publication signing key")
        }
        val process = ProcessBuilder(
            "gpg",
            "--homedir",
            gpgHome.absolutePath,
            "--batch",
            "--with-colons",
            "--import-options",
            "show-only",
            "--dry-run",
            "--import",
        )
            .start()
        process.outputStream.bufferedWriter().use { it.write(key) }
        val keyMetadata = process.inputStream.bufferedReader().readText()
        val errors = process.errorStream.bufferedReader().readText()
        if (process.waitFor() != 0) {
            throw GradleException("Could not inspect the OpenPGP publication signing key: $errors")
        }
        val primaryKey = keyMetadata.lineSequence().firstOrNull { it.startsWith("sec:") }
            ?: throw GradleException("The OpenPGP publication signing key has no primary public key")
        val expiry = primaryKey.split(':').getOrNull(6)?.toLongOrNull() ?: 0
        if (expiry > 0 && expiry <= System.currentTimeMillis() / 1000) {
            throw GradleException("The OpenPGP publication signing key has expired. Renew or replace it before publishing.")
        }
    }
}
