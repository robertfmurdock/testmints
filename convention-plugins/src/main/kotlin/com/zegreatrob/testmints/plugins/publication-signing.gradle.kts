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

tasks.withType<Sign>().configureEach {
    doFirst(ValidatePublicationSigningKey(signingKey))
}
