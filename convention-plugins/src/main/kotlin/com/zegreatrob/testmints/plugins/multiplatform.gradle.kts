package com.zegreatrob.testmints.plugins

import org.jetbrains.kotlin.gradle.ExperimentalKotlinGradlePluginApi

plugins {
    kotlin("multiplatform")
    id("com.zegreatrob.testmints.plugins.reports")
    id("org.jmailen.kotlinter")
}

// Kotlin 2.5.0's Swift Export worker pulls OpenTelemetry 1.41.0.
configurations.matching { it.name == "swiftExportClasspathResolvable" }.configureEach {
    resolutionStrategy.force(
        "io.opentelemetry:opentelemetry-api:1.67.0",
        "io.opentelemetry:opentelemetry-context:1.67.0",
    )
}

kotlin {
    jvmToolchain(21)
    @OptIn(ExperimentalKotlinGradlePluginApi::class)
    compilerOptions {
        allWarningsAsErrors = true
    }
}
