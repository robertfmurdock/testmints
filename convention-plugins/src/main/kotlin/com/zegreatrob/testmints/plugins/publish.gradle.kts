package com.zegreatrob.testmints.plugins

plugins {
    id("com.zegreatrob.testmints.plugins.pom-metadata")
    id("com.zegreatrob.testmints.plugins.publication-signing")
}

group = "com.zegreatrob.testmints"

tasks {
    publish { finalizedBy("::closeAndReleaseSonatypeStagingRepository") }

    val javadocJar = register<Jar>("javadocJar") {
        description = "Assembles the Javadoc archive for the JVM publication."
        archiveClassifier.set("javadoc")
        from("${rootDir.absolutePath}/javadocs")
    }
    publishing.publications {
        jvmPublication().withType<MavenPublication> {
            artifact(javadocJar)
        }
    }
}

fun PublicationContainer.jvmPublication(): NamedDomainObjectSet<Publication> = matching { it.name == "jvm" }
