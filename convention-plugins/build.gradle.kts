import com.zegreatrob.tools.dashboard.MergeJUnitCounts
import nl.littlerobots.vcu.plugin.versionSelector

plugins {
    `kotlin-dsl`
    id("java-gradle-plugin")
    alias(libs.plugins.com.zegreatrob.tools.dashboard.test.summary)
    alias(libs.plugins.nl.littlerobots.version.catalog.update)
}

java {
    toolchain {
        languageVersion.set(JavaLanguageVersion.of(21))
    }
}

dependencies {
    implementation(libs.bouncycastle.openpgp)
    testImplementation(kotlin("test-junit"))
    testImplementation(gradleTestKit())
    testImplementation(libs.testmints.standard)
    implementation(platform(libs.kotlin.bom))
    implementation(libs.kotlin.gradle.plugin)
    implementation(libs.nl.littlerobots.vcu.plugin)
    implementation(libs.kotlinter.gradle)
    implementation(libs.gradle.nexus.publish.plugin)
}

tasks {
    register<Sync>("collectResults") {
        group = "verification"
        description = "Collects test reports and results."
        dependsOn(provider { (getTasksByName("collectResults", true) - this).toList() })
        mustRunAfter(project.tasks.withType<AbstractTestTask>())
        from(layout.buildDirectory.dir("reports")) { into("convention-plugins/results/reports") }
        from(layout.buildDirectory.dir("test-results")) { into("convention-plugins/results/test-results") }
        into(layout.buildDirectory.dir("test-output"))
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


versionCatalogUpdate {
    sortByKey.set(true)
    keep {
        keepUnusedVersions.set(true)
    }
    val rejectRegex = "^[0-9.]+[0-9](-RC.*|-M[0-9]*|.*-beta.*|.*-alpha.*)$".toRegex(RegexOption.IGNORE_CASE)
    val excludedVersions = rootDir.resolve("../gradle/vcu-exclusions.txt")
        .readLines()
        .map { it.substringBefore('#').trim() }
        .toSet()
    versionSelector { versionCandidate ->
        !rejectRegex.matches(versionCandidate.candidate.version) &&
            versionCandidate.candidate.displayName !in excludedVersions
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
