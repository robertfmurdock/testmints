package com.zegreatrob.testmints.plugins

import org.jetbrains.kotlin.gradle.ExperimentalKotlinGradlePluginApi

plugins {
    kotlin("multiplatform")
    id("com.zegreatrob.testmints.plugins.reports")
    id("org.jmailen.kotlinter")
}

// Kotlin 2.5.0's Swift Export worker and ktlint's analysis API pull OpenTelemetry 1.41.0.
configurations.matching { it.name == "swiftExportClasspathResolvable" || it.name == "ktlint" }.configureEach {
    resolutionStrategy.force(
        "io.opentelemetry:opentelemetry-api:1.67.0",
        "io.opentelemetry:opentelemetry-context:1.67.0",
    )
}

configurations.named("ktlint") {
    resolutionStrategy.force("com.google.guava:guava:33.7.2-jre")
    // The original org.lz4 module has no release covering all the advisories.
    resolutionStrategy.dependencySubstitution {
        substitute(module("org.lz4:lz4-java")).using(module("at.yawk.lz4:lz4-java:1.17.1"))
    }
}

kotlin {
    jvmToolchain(21)
    @OptIn(ExperimentalKotlinGradlePluginApi::class)
    compilerOptions {
        allWarningsAsErrors = true
    }
}
