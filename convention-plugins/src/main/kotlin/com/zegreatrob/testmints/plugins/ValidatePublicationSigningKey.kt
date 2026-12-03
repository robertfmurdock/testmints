package com.zegreatrob.testmints.plugins

import org.bouncycastle.openpgp.PGPUtil
import org.bouncycastle.openpgp.jcajce.JcaPGPSecretKeyRing
import org.gradle.api.Action
import org.gradle.api.Task
import org.gradle.api.provider.Provider
import org.gradle.api.GradleException
import java.time.Instant

class ValidatePublicationSigningKey(private val armoredKey: Provider<String>) : Action<Task> {
    override fun execute(task: Task) {
        val key = armoredKey.orNull ?: return
        val publicKey = PGPUtil.getDecoderStream(key.byteInputStream()).use {
            JcaPGPSecretKeyRing(it).secretKey.publicKey
        }
        val validSeconds = publicKey.validSeconds
        task.logger.info(
            "Publication signing key validation: task={}, fingerprint={}, created={}, validSeconds={}",
            task.path,
            publicKey.fingerprint.joinToString("") { "%02x".format(it) },
            publicKey.creationTime,
            validSeconds,
        )
        if (validSeconds > 0 && !Instant.now().isBefore(publicKey.creationTime.toInstant().plusSeconds(validSeconds))) {
            throw GradleException("The OpenPGP publication signing key has expired. Renew or replace it before publishing.")
        }
    }
}
