package com.zegreatrob.testmints.plugins

import org.gradle.plugins.signing.Sign
import java.util.Base64

plugins {
    `maven-publish`
    signing
}

val signingKey = providers.gradleProperty("signingKey").map {
    Base64.getDecoder().decode(it).toString(Charsets.UTF_8)
}

signing {
    signingKey.orNull?.let { key ->
        useInMemoryPgpKeys(key, providers.gradleProperty("signingPassword").orNull)
    }
    sign(publishing.publications)
}

val validatePublicationSigningKey = tasks.register<ValidatePublicationSigningKey>("validatePublicationSigningKey") {
    armoredKey.set(signingKey)
}

tasks.withType<Sign>().configureEach {
    dependsOn(validatePublicationSigningKey)
}
