package com.zegreatrob.testmints.plugins

import org.bouncycastle.openpgp.PGPUtil
import org.bouncycastle.openpgp.jcajce.JcaPGPSecretKeyRing
import org.gradle.api.DefaultTask
import org.gradle.api.GradleException
import org.gradle.api.provider.Property
import org.gradle.api.tasks.Internal
import org.gradle.api.tasks.TaskAction
import java.time.Instant

abstract class ValidatePublicationSigningKey : DefaultTask() {
    @get:Internal
    abstract val armoredKey: Property<String>

    @TaskAction
    fun validate() {
        val key = armoredKey.orNull ?: return
        val publicKey = PGPUtil.getDecoderStream(key.byteInputStream()).use {
            JcaPGPSecretKeyRing(it).secretKey.publicKey
        }
        val validSeconds = publicKey.validSeconds
        if (validSeconds > 0 && !Instant.now().isBefore(publicKey.creationTime.toInstant().plusSeconds(validSeconds))) {
            throw GradleException("The OpenPGP publication signing key has expired. Renew or replace it before publishing.")
        }
    }
}
