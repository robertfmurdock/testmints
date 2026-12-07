package com.zegreatrob.testmints.plugins

import org.gradle.plugins.signing.Sign
import java.util.Base64

plugins {
    `maven-publish`
    signing
}

// Kotlin's publishing helpers resolve their own Bouncy Castle 1.84.
configurations.matching { it.name == "kotlinBouncyCastleConfiguration" }.configureEach {
    resolutionStrategy.eachDependency {
        if (requested.group == "org.bouncycastle" && requested.version == "1.84") {
            useVersion("1.87")
        }
    }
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
