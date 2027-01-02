import com.zegreatrob.tools.dashboard.MergeJUnitCounts
import nl.littlerobots.vcu.plugin.versionSelector
import java.lang.module.ModuleDescriptor.Version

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
    // Keep temporary overrides on their selected major and JVM variant.
    val overrides = listOf(libs.bouncycastle.openpgp, libs.guava, libs.jackson.bom, libs.lz4, libs.opentelemetry.api)
        .associate { alias ->
            val dependency = alias.get()
            val major = dependency.versionConstraint.requiredVersion.substringBefore('.')
            val suffix = if (dependency.name == "guava") "-jre" else ""
            dependency.module to Regex("""$major(\.\d+)+$suffix""")
        }
    versionSelector { versionCandidate ->
        val candidate = versionCandidate.candidate
        val allowed = overrides[candidate.moduleIdentifier]
        val accepted = if (allowed == null) {
            !rejectRegex.matches(candidate.version)
        } else {
            allowed.matches(candidate.version) &&
                Version.parse(candidate.version.removeSuffix("-jre")) >=
                Version.parse(versionCandidate.currentVersion.removeSuffix("-jre"))
        }
        accepted && candidate.displayName !in excludedVersions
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

val deliveryRuntime = configurations.create("deliveryRuntime")
val fingerprintVersion = rootLibs.plugins.com.zegreatrob.tools.fingerprint.get().version
dependencies {
    val fingerprint = "com.zegreatrob.tools:fingerprint-plugin:$fingerprintVersion"
    compileOnly(fingerprint) { isTransitive = false }
    testImplementation(fingerprint) { isTransitive = false }
    deliveryRuntime(fingerprint) { isTransitive = false }
    deliveryRuntime(kotlin("stdlib"))
}

tasks.register<Sync>("prepareDelivery") {
    group = "publishing"
    description = "Assemble the standalone release runner for clean checkout recovery."
    from(tasks.jar, deliveryRuntime)
    // Fingerprint uses Gradle's Groovy JSON parser to validate Maven module metadata.
    from(requireNotNull(gradle.gradleHomeDir).resolve("lib")) {
        include("groovy-?.*.jar", "groovy-json-*.jar")
    }
    into(layout.buildDirectory.dir("delivery"))
}
