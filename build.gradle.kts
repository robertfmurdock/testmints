import com.zegreatrob.tools.workcards.NextWorkCardTask
import nl.littlerobots.vcu.plugin.versionSelector
import java.time.LocalDate
import java.time.ZoneOffset

plugins {
    id("com.zegreatrob.testmints.plugins.versioning")
    alias(libs.plugins.nl.littlerobots.version.catalog.update)
    alias(libs.plugins.com.zegreatrob.tools.tagger)
    alias(libs.plugins.com.zegreatrob.tools.digger)
    alias(libs.plugins.com.zegreatrob.tools.fingerprint)
    alias(libs.plugins.com.zegreatrob.tools.dashboard.test.summary)
    alias(libs.plugins.com.zegreatrob.tools.work.cards)
    base
}

group = "com.zegreatrob.testmints"

workCards {
    exampleFile.set("agents.d/context/WORK_CARD_EXAMPLE.md")
}

tasks.named<NextWorkCardTask>("nextWorkCardId") {
    prefix.convention("MINT")
}

val includedBuildVerificationDependencies = configurations.dependencyScope("includedBuildVerificationDependencies")

val dashboardBuildTestCounts = configurations.resolvable("dashboardBuildTestCounts") {
    attributes {
        attribute(Category.CATEGORY_ATTRIBUTE, objects.named(Category.VERIFICATION))
        attribute(VerificationType.VERIFICATION_TYPE_ATTRIBUTE, objects.named("dashboard-build-test-counts"))
    }
}
dashboardBuildTestCounts.configure {
    extendsFrom(includedBuildVerificationDependencies.get())
}

val collectedReports = configurations.resolvable("collectedReports") {
    attributes {
        attribute(Category.CATEGORY_ATTRIBUTE, objects.named(Category.VERIFICATION))
        attribute(VerificationType.VERIFICATION_TYPE_ATTRIBUTE, objects.named("collected-test-reports"))
    }
}
collectedReports.configure {
    extendsFrom(includedBuildVerificationDependencies.get())
}

dependencies {
    add("includedBuildVerificationDependencies", "com.zegreatrob.testmints:testmints:1")
    add("includedBuildVerificationDependencies", "com.zegreatrob.testmints.dashboard:plugins:1")
    add("includedBuildVerificationDependencies", "com.zegreatrob.testmints.dashboard:plugins-test:1")
    add("includedBuildVerificationDependencies", "com.zegreatrob.testmints.dashboard:convention-plugins:1")
}

dashboardTestSummary {
    includedCounts.from(dashboardBuildTestCounts)
    val javascript = gradle.includedBuild("javascript")
    reports.from(
        files(javascript.projectDir.resolve("check-results/vitest.junit.xml"))
            .builtBy(javascript.task(":npmCheck")),
    )
}

tagger {
    releaseBranch = "master"
    githubReleaseEnabled.set(true)
    githubReleaseDraft.set(true)
    githubReleaseAssets.from(
        files(
            layout.buildDirectory.file("aggregate-fingerprint.txt"),
            layout.buildDirectory.file("aggregate-fingerprint-manifest.log"),
        ).builtBy(tasks.aggregateFingerprints),
    )
}

fingerprintConfig {
    includedBuilds = listOf("libraries", "plugins", "javascript")
}

// Recheck the Central quota pause when Gradle reuses the configuration cache.
abstract class MavenReleasesPaused : ValueSource<Boolean, ValueSourceParameters.None> {
    companion object {
        val resumeOn: LocalDate = LocalDate.parse("2027-01-01")
    }

    override fun obtain() = LocalDate.now(ZoneOffset.UTC).isBefore(resumeOn)
}

tasks {
    assemble {
        dependsOn(aggregateFingerprints)
        dependsOn(gradle.includedBuild("javascript").task(":assemble"))
    }
    val librariesBuild = gradle.includedBuild("libraries")
    val publishableBuilds = listOf(
        librariesBuild,
        gradle.includedBuild("plugins"),
    )
    val pluginsTestBuild = gradle.includedBuild("plugins-test")
    val catalogOwnerBuilds = publishableBuilds + gradle.includedBuild("convention-plugins")
    val includedBuilds = catalogOwnerBuilds + pluginsTestBuild
    val stable = !project.version.toString().contains("SNAPSHOT")
    val mavenReleasesPaused = providers.of(MavenReleasesPaused::class) {}
    val publish = register("publish") {
        group = "publishing"
        description = "Publishes the libraries and Gradle plugins."
        mustRunAfter(check)
        if (stable && mavenReleasesPaused.get()) {
            logger.lifecycle("Central quota reached. Stable Maven and Gradle plugin publishing paused until ${MavenReleasesPaused.resumeOn} UTC.")
        } else {
            dependsOn(provider { publishableBuilds.map { it.task(":publish") } })
        }
    }
    register<Exec>("updateDependencies") {
        group = "build setup"
        description = "Updates Gradle catalogs, npm dependencies and Kotlin Yarn locks."
        dependsOn("versionCatalogUpdate")
        // Configure Kotlin again so Yarn resolves against the newly written catalogs.
        commandLine(rootDir.resolve("gradlew"), "kotlinUpgradeYarnLock")
    }
    "versionCatalogUpdate" {
        dependsOn(gradle.includedBuild("javascript").task(":updateDependencies"))
        dependsOn(provider { catalogOwnerBuilds.map { it.task(":versionCatalogUpdate") } })
    }
    register("kotlinUpgradeYarnLock") {
        group = "build setup"
        description = "Updates Yarn lockfiles for the included Kotlin builds."
        dependsOn(
            librariesBuild.task(":kotlinUpgradeYarnLock"),
            pluginsTestBuild.task(":kotlinUpgradeYarnLock"),
        )
    }
    register<Sync>("collectResults") {
        group = "verification"
        description = "Collects test reports and results."
        from(collectedReports)
        from("javascript/check-results") { into("javascript") }
        into(rootProject.layout.buildDirectory.dir("test-output/${project.path}".replace(":", "/")))
    }
    register("formatKotlin") {
        group = "formatting"
        description = "Formats Kotlin sources."
        dependsOn(provider { (getTasksByName("formatKotlin", true) - this).toList() })
        dependsOn(provider { includedBuilds.map { it.task(":formatKotlin") } })
    }
    register("lintKotlin") {
        group = "verification"
        description = "Checks Kotlin source formatting."
        dependsOn(provider { (getTasksByName("lintKotlin", true) - this).toList() })
        dependsOn(provider { includedBuilds.map { it.task(":lintKotlin") } })
    }
    check {
        dependsOn(gradle.includedBuild("javascript").task(":check"))
        dependsOn(provider { (getTasksByName("check", true) - this).toList() })
        dependsOn(provider { includedBuilds.map { it.task(":check") } })
        finalizedBy("dashboardTestSummary")
    }
    clean {
        dependsOn(gradle.includedBuild("javascript").task(":clean"))
        dependsOn(provider { includedBuilds.map { it.task(":clean") } })
    }
    release {
        mustRunAfter(check, assemble)
        finalizedBy(publish, currentContributionData)
    }
    named("githubReleasePublish") {
        if (stable && !mavenReleasesPaused.get()) {
            dependsOn(publish)
            dependsOn(publishableBuilds.map { it.task(":closeAndReleaseSonatypeStagingRepository") })
        }
    }
    currentContributionData {
        mustRunAfter(tag)
    }
}

abstract class StageActionPublication : Exec() {
    @get:OutputFile
    abstract val repositoryArchive: RegularFileProperty

    @get:Inject
    abstract val fileOperations: FileSystemOperations
}

val stageActionPublication = tasks.register<StageActionPublication>("stageActionPublication") {
    val scripts = fileTree("plugins-test/publication") {
        include("settings.gradle", "local.gradle", "stage.sh")
    }
    val sources = fileTree(".") {
        include("gradle.properties", "gradle/vcu-exclusions.txt")
        listOf("convention-plugins", "libraries", "plugins").forEach {
            include(
                "$it/*.kts",
                "$it/gradle/**",
                "$it/src/main/**",
                "$it/*/*.kts",
                "$it/*/src/main/**",
                "$it/*/src/*Main/**"
            )
        }
    }
    val javaHome = System.getProperty("java.home")
    inputs.files(scripts, sources, "gradlew", "gradle/wrapper")
    inputs.property("javaHome", javaHome)
    inputs.property("javaVersion", System.getProperty("java.runtime.version"))
    repositoryArchive.set(layout.buildDirectory.file("action-repository.zip"))

    // Start both publications in a private workspace with no old artifacts.
    val workspace = temporaryDir
    val operations = fileOperations
    doFirst {
        operations.sync {
            from(sources, scripts)
            into(workspace)
        }
    }
    environment("JAVA_HOME", javaHome)
    workingDir(workspace)
    commandLine("bash", "stage.sh", rootDir.resolve("gradlew"), repositoryArchive.get().asFile)
}

val publicationFixture = tasks.register<Sync>("prepareActionPublication") {
    from(zipTree(stageActionPublication.flatMap { it.repositoryArchive }))
    from("plugins-test/publication") { include("consumer/**", "consume.sh", "metadata.py") }
    into(layout.buildDirectory.dir("action-publication"))
    // Remove extra files too, even if the archive and previous outputs are unchanged.
    outputs.upToDateWhen { false }
}

val checkActionMetadata = tasks.register<Exec>("checkActionMetadata") {
    group = "verification"
    dependsOn(publicationFixture)
    workingDir(publicationFixture.map { it.destinationDir })
    commandLine("python3", "metadata.py")
}

val checkActionConsumer = tasks.register<Exec>("checkActionConsumer") {
    group = "verification"
    dependsOn(publicationFixture)
    environment("JAVA_HOME", System.getProperty("java.home"))
    workingDir(publicationFixture.map { it.destinationDir })
    commandLine("bash", "consume.sh", rootDir.resolve("gradlew"))
}

tasks.check {
    dependsOn(checkActionMetadata, checkActionConsumer)
}
