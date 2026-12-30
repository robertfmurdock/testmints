package com.zegreatrob.testmints.plugins

import org.jetbrains.kotlin.gradle.ExperimentalKotlinGradlePluginApi

plugins {
    kotlin("multiplatform")
    id("com.zegreatrob.testmints.plugins.reports")
    id("org.jmailen.kotlinter")
}

// Kotlin 2.5.0's Swift Export worker and ktlint's analysis API pull OpenTelemetry 1.41.0.
configurations.matching { it.name == "swiftExportClasspathResolvable" || it.name == "ktlint" }.configureEach {
    val telemetry = buildTool("opentelemetry-api")
    resolutionStrategy.force(
        telemetry.toString(),
        "io.opentelemetry:opentelemetry-context:${telemetry.version}",
    )
}

configurations.named("ktlint") {
    resolutionStrategy.force(buildTool("guava").toString())
    // The original org.lz4 module has no release covering all the advisories.
    resolutionStrategy.dependencySubstitution {
        substitute(module("org.lz4:lz4-java")).using(module(buildTool("lz4").toString()))
    }
}

kotlin {
    jvmToolchain(21)
    @OptIn(ExperimentalKotlinGradlePluginApi::class)
    compilerOptions {
        allWarningsAsErrors = true
    }
}
