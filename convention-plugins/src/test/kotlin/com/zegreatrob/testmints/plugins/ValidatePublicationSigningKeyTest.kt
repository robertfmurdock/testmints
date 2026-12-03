package com.zegreatrob.testmints.plugins

import org.gradle.api.GradleException
import org.gradle.testfixtures.ProjectBuilder
import java.nio.file.Files
import java.nio.file.Path
import java.nio.file.attribute.PosixFilePermissions
import java.util.concurrent.TimeUnit
import kotlin.test.Test
import kotlin.test.assertFailsWith
import kotlin.test.assertTrue

class ValidatePublicationSigningKeyTest {
    @Test
    fun whenKeyIsCurrentValidationSucceeds() {
        withSigningKey(expired = false) { task ->
            task.validate()
        }
    }

    @Test
    fun whenKeyIsExpiredValidationFailsWithExpiryMessage() {
        withSigningKey(expired = true) { task ->
            val failure = assertFailsWith<GradleException> { task.validate() }

            assertTrue(failure.message.orEmpty().contains("signing key has expired"))
        }
    }

    private fun withSigningKey(expired: Boolean, scenario: (ValidatePublicationSigningKey) -> Unit) {
        val directory = Files.createTempDirectory(Path.of("/tmp"), "mint-key-").toFile()
        try {
            val home = directory.resolve("gpg").apply { mkdir() }
            Files.setPosixFilePermissions(home.toPath(), PosixFilePermissions.fromString("rwx------"))
            val command = mutableListOf("gpg", "--homedir", home.path, "--batch", "--pinentry-mode", "loopback", "--passphrase", "")
            if (expired) command.addAll(listOf("--faked-system-time", "20200101T000000"))
            command.addAll(listOf("--quick-generate-key", "Test fixture <fixture@example.invalid>", "ed25519", "sign", "1y"))
            val log = directory.resolve("generation.log")
            val generation = ProcessBuilder(command).redirectErrorStream(true).redirectOutput(log).start()
            check(generation.waitFor(30, TimeUnit.SECONDS)) { "Fixture key generation timed out" }
            check(generation.exitValue() == 0) { log.readText() }
            val export = ProcessBuilder("gpg", "--homedir", home.path, "--batch", "--armor", "--export-secret-keys")
                .redirectError(log).start()
            val key = export.inputStream.bufferedReader().readText()
            check(export.waitFor() == 0) { log.readText() }
            val project = ProjectBuilder.builder().withProjectDir(directory.resolve("project").apply { mkdir() }).build()
            val task = project.tasks.register("validateKey", ValidatePublicationSigningKey::class.java).get()
            task.armoredKey.set(key)

            scenario(task)
        } finally {
            directory.deleteRecursively()
        }
    }
}
