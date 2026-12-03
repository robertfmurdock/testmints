package com.zegreatrob.testmints.plugins

import org.bouncycastle.openpgp.PGPUtil
import org.bouncycastle.openpgp.jcajce.JcaPGPSecretKeyRing
import org.gradle.testkit.runner.GradleRunner
import org.gradle.testkit.runner.TaskOutcome
import java.nio.file.Files
import java.nio.file.Path
import java.nio.file.attribute.PosixFilePermissions
import java.time.Instant
import java.util.Base64
import java.util.concurrent.TimeUnit
import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertTrue

class ValidatePublicationSigningKeyTest {
    @Test
    fun whenKeyIsCurrentPublicationSucceeds() {
        withSigningKey(expired = false) { runner, fingerprint ->
            val result = runner.withArguments("publish", "--configuration-cache", "--info").build()

            assertTrue(result.output.contains("fingerprint=$fingerprint"), result.output)
            assertEquals(TaskOutcome.SUCCESS, result.task(":signMavenPublication")?.outcome, result.output)
            assertEquals(TaskOutcome.SUCCESS, result.task(":publishMavenPublicationToTestRepository")?.outcome)
        }
    }

    @Test
    fun whenKeyIsExpiredPublicationFailsBeforeUpload() {
        withSigningKey(expired = true) { runner, fingerprint ->
            val result = runner.withArguments("publish", "--configuration-cache", "--info").buildAndFail()

            assertTrue(result.output.contains("fingerprint=$fingerprint"), result.output)
            assertEquals(TaskOutcome.FAILED, result.task(":signMavenPublication")?.outcome, result.output)
            assertTrue(result.output.contains("signing key has expired"), result.output)
            assertEquals(null, result.task(":publishMavenPublicationToTestRepository"))
        }
    }

    @Test
    fun whenKeyIsExpiredOrdinaryBuildSucceedsWithoutSigning() {
        withSigningKey(expired = true) { runner, _ ->
            val result = runner.withArguments("assemble", "--configuration-cache", "--info").build()

            assertEquals(TaskOutcome.SUCCESS, result.task(":jar")?.outcome)
            assertEquals(null, result.task(":signMavenPublication"))
        }
    }

    private fun withSigningKey(expired: Boolean, scenario: (GradleRunner, String) -> Unit) {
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
            val inspection = ProcessBuilder("gpg", "--homedir", home.path, "--batch", "--with-colons", "--list-keys")
                .redirectError(log).start()
            val publicMetadata = inspection.inputStream.bufferedReader().readText()
            check(inspection.waitFor() == 0) { log.readText() }
            val gpgKey = publicMetadata.lineSequence().first { it.startsWith("pub:") }.split(':')
            val gpgExpiration = gpgKey[6].toLongOrNull()
            check(gpgExpiration != null && (Instant.now().epochSecond >= gpgExpiration) == expired) {
                "GPG fixture expiration mismatch: $publicMetadata"
            }
            val publicKey = PGPUtil.getDecoderStream(key.byteInputStream()).use {
                JcaPGPSecretKeyRing(it).secretKey.publicKey
            }
            val fingerprint = publicKey.fingerprint.joinToString("") { "%02x".format(it) }
            val expiration = publicKey.creationTime.toInstant().plusSeconds(publicKey.validSeconds)
            check(publicKey.validSeconds > 0 && (!Instant.now().isBefore(expiration)) == expired) {
                "Bouncy Castle fixture expiration mismatch: fingerprint=$fingerprint, " +
                    "created=${publicKey.creationTime}, validSeconds=${publicKey.validSeconds}, expires=$expiration; GPG=$publicMetadata"
            }
            println("Signing fixture: fingerprint=$fingerprint, created=${publicKey.creationTime}, expires=$expiration, expired=$expired")
            val project = directory.resolve("project").apply { mkdir() }
            project.resolve("settings.gradle.kts").writeText("rootProject.name = \"signing-fixture\"")
            project.resolve("build.gradle.kts").writeText(
                """
                plugins {
                    java
                    id("com.zegreatrob.testmints.plugins.publication-signing")
                }
                group = "fixture"
                version = "1.0"
                publishing {
                    publications {
                        create<MavenPublication>("maven") { from(components["java"]) }
                    }
                    repositories {
                        maven {
                            name = "test"
                            url = uri(layout.buildDirectory.dir("repository"))
                        }
                    }
                }
                """.trimIndent()
            )
            project.resolve("gradle.properties").writeText(
                "signingKey=" + Base64.getEncoder().encodeToString(key.toByteArray()) + "\nsigningPassword=\n"
            )
            val runner = GradleRunner.create()
                .withProjectDir(project)
                .withPluginClasspath()
                .withEnvironment(System.getenv() - setOf("ORG_GRADLE_PROJECT_signingKey", "ORG_GRADLE_PROJECT_signingPassword"))

            scenario(runner, fingerprint)
        } finally {
            directory.deleteRecursively()
        }
    }
}
