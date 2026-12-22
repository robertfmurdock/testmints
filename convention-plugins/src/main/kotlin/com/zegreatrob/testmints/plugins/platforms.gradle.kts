package com.zegreatrob.testmints.plugins

import org.jetbrains.kotlin.gradle.ExperimentalWasmDsl
import org.jetbrains.kotlin.gradle.plugin.KotlinPlatformType
import org.jetbrains.kotlin.gradle.plugin.mpp.KotlinNativeTarget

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

    // Keep the module name so consumer debuggers can distinguish dependency sources.
    val klibBase = rootDir.absolutePath
    targets.configureEach {
        if (platformType in setOf(KotlinPlatformType.js, KotlinPlatformType.wasm, KotlinPlatformType.native)) {
            compilations.named("main") {
                compileTaskProvider.configure {
                    compilerOptions.freeCompilerArgs.add("-Xklib-relative-path-base=$klibBase")
                }
            }
        }
    }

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
}

kotlin.targets.withType<KotlinNativeTarget>().configureEach {
    val target = name.replaceFirstChar { it.uppercaseChar() }
    val signing = tasks.named { it == "sign${target}Publication" }
    tasks.named("compileTestKotlin$target") { mustRunAfter(signing) }
    tasks.named("linkDebugTest$target") { mustRunAfter(signing) }
}
