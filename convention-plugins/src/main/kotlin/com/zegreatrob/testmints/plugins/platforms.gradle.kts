package com.zegreatrob.testmints.plugins

import org.jetbrains.kotlin.gradle.ExperimentalWasmDsl

plugins {
    id("com.zegreatrob.testmints.plugins.multiplatform")
}

kotlin {
    jvm()
    js {
        nodejs {}
        useEsModules()
        compilerOptions { target = "es2015" }
    }

    @OptIn(ExperimentalWasmDsl::class)
    wasmJs {
        nodejs()
        useEsModules()
        compilerOptions { target = "es2015" }
    }
    macosArm64()
    iosArm64()
    iosSimulatorArm64()
    linuxArm64()
    linuxX64()
    mingwX64()

    sourceSets {
        getByName("jvmTest") {
            dependencies {
                implementation("org.junit.jupiter:junit-jupiter-api")
                implementation("org.junit.jupiter:junit-jupiter-engine")
                runtimeOnly("org.junit.platform:junit-platform-launcher")
            }
        }
    }
}

tasks {
    named("jvmTest", Test::class) {
        systemProperty("junit.jupiter.extensions.autodetection.enabled", "true")
        useJUnitPlatform()
    }
    for (target in listOf("LinuxArm64", "LinuxX64", "MingwX64")) {
        val signing = named { it == "sign${target}Publication" }
        named("compileTestKotlin$target") { mustRunAfter(signing) }
        named("linkDebugTest$target") { mustRunAfter(signing) }
    }
}
