import com.zegreatrob.tools.dashboard.MergeJUnitCounts
plugins {
    id("com.zegreatrob.testmints.plugins.js-test-dependencies")
    base
    alias(libs.plugins.com.zegreatrob.tools.dashboard.test.summary)
}

// Kotlin/Wasm tooling is otherwise stored in the user's shared ~/.kotlin directory.
// Keep it local to this included build so its task outputs are not shared with libraries.
extra["kotlin.user.home"] = layout.projectDirectory.dir(".kotlin-user-home").asFile.absolutePath

val kotlinVersion = libs.versions.kotlin.toolchain.get()
val coroutinesVersion = libs.versions.kotlinx.coroutines.get()
val serializationVersion = libs.versions.kotlinx.serialization.get()

allprojects {
    configurations.configureEach {
        // Ktlint runs in an isolated worker with its own Kotlin compiler dependencies.
        // Do not overwrite that toolchain with the versions used by this build.
        if (isCanBeResolved && name != "ktlint") {
            resolutionStrategy.force(
                "org.jetbrains.kotlinx:kotlinx-coroutines-core:$coroutinesVersion",
                "org.jetbrains.kotlinx:kotlinx-coroutines-test:$coroutinesVersion",
                "org.jetbrains.kotlinx:kotlinx-serialization-json:$serializationVersion",
                "org.jetbrains.kotlinx:kotlinx-serialization-core:$serializationVersion",
            )
            resolutionStrategy.eachDependency {
                if (requested.group == "org.jetbrains.kotlin") {
                    useVersion(kotlinVersion)
                }
                if (requested.group == "org.jetbrains.kotlinx") {
                    if (requested.name.startsWith("kotlinx-coroutines")) {
                        useVersion(coroutinesVersion)
                    }
                    if (requested.name.startsWith("kotlinx-serialization")) {
                        useVersion(serializationVersion)
                    }
                }
            }
        }
    }
}

tasks {
    register("collectResults") {
        group = "verification"
        description = "Collects test reports and results."
        dependsOn(provider { (getTasksByName("collectResults", true) - this).toList() })
    }
    register("formatKotlin") {
        group = "formatting"
        description = "Formats Kotlin sources."
        dependsOn(provider { (getTasksByName("formatKotlin", true) - this).toList() })
    }
    register("lintKotlin") {
        group = "verification"
        description = "Checks Kotlin source formatting."
        dependsOn(provider { (getTasksByName("lintKotlin", true) - this).toList() })
    }
    check {
        dependsOn(provider { (getTasksByName("check", true) - this).toList() })
    }
    clean {
        dependsOn(provider { (getTasksByName("clean", true) - this).toList() })
    }
}


group = "com.zegreatrob.testmints.dashboard"

configurations.consumable("dashboardBuildTestCountsElements") {
    attributes {
        attribute(Category.CATEGORY_ATTRIBUTE, objects.named(Category.VERIFICATION))
        attribute(VerificationType.VERIFICATION_TYPE_ATTRIBUTE, objects.named("dashboard-build-test-counts"))
    }
    outgoing.artifact(tasks.named<MergeJUnitCounts>("collectDashboardBuildTestCounts").flatMap { it.countsFile })
}

configurations.consumable("collectedReportsElements") {
    attributes {
        attribute(Category.CATEGORY_ATTRIBUTE, objects.named(Category.VERIFICATION))
        attribute(VerificationType.VERIFICATION_TYPE_ATTRIBUTE, objects.named("collected-test-reports"))
    }
    outgoing.artifact(layout.buildDirectory.dir("test-output")) { builtBy(tasks.named("collectResults")) }
}
