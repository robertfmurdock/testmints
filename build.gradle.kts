import com.zegreatrob.testmints.plugins.distributeAfterPublication
import com.zegreatrob.testmints.plugins.distributeMaven
import com.zegreatrob.testmints.plugins.publishReleaseCandidate
import com.zegreatrob.tools.archive.GitHubComparison
import com.zegreatrob.tools.selectivePublication
import com.zegreatrob.tools.workcards.NextWorkCardTask
import nl.littlerobots.vcu.plugin.versionSelector
import java.nio.file.Files
import java.security.MessageDigest
import java.time.LocalDate
import java.time.ZoneOffset

plugins {
    // Load Fingerprint first so the shared Tools package has its implementation version.
    alias(libs.plugins.com.zegreatrob.tools.fingerprint)
    id("com.zegreatrob.testmints.plugins.versioning")
    alias(libs.plugins.nl.littlerobots.version.catalog.update)
    alias(libs.plugins.com.zegreatrob.tools.tagger)
    alias(libs.plugins.com.zegreatrob.tools.digger)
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
    extendsFrom(includedBuildVerificationDependencies)
}

val collectedReports = configurations.resolvable("collectedReports") {
    attributes {
        attribute(Category.CATEGORY_ATTRIBUTE, objects.named(Category.VERIFICATION))
        attribute(VerificationType.VERIFICATION_TYPE_ATTRIBUTE, objects.named("collected-test-reports"))
    }
}
collectedReports.configure {
    extendsFrom(includedBuildVerificationDependencies)
}

dependencies {
    add("includedBuildVerificationDependencies", "com.zegreatrob.testmints:testmints:1")
    add("includedBuildVerificationDependencies", "com.zegreatrob.testmints.dashboard:plugins:1")
    add("includedBuildVerificationDependencies", "com.zegreatrob.testmints.dashboard:plugins-test:1")
    add("includedBuildVerificationDependencies", "com.zegreatrob.testmints.dashboard:convention-plugins:1")
}

val javascriptBuild = gradle.includedBuild("javascript")

dashboardTestSummary {
    includedCounts.from(dashboardBuildTestCounts)
    reports.from(
        files(javascriptBuild.projectDir.resolve("check-results/vitest.junit.xml"))
            .builtBy(javascriptBuild.task(":npmCheck")),
    )
}

val stable = !version.toString().contains("SNAPSHOT")
val npmCandidate = layout.projectDirectory.file(
    providers.gradleProperty("version").map { "javascript/.release/continuous-excellence-testmints-js-$it.tgz" },
)
if (stable) publishReleaseCandidate(npmCandidate)
val approvedArchive = layout.buildDirectory.file("publications.zip")
val approval = providers.environmentVariable("PUBLICATION_APPROVAL")

tagger {
    releaseBranch = "master"
    githubReleaseEnabled.set(true)
    githubReleaseDraft.set(true)
    if (stable) {
        githubReleaseAssets.from(approvedArchive)
        githubReleaseAssets.from(files(npmCandidate).builtBy(javascriptBuild.task(":verifyRelease")))
    }
    githubReleaseAssets.from(
        tasks.aggregateFingerprints.flatMap { it.outputFile },
        tasks.aggregateFingerprints.flatMap { it.outputManifestFile },
        tasks.aggregateFingerprints.flatMap { it.projectManifest },
        tasks.generatePublicationFingerprints.flatMap { it.manifest },
    )
}

// Fingerprint reports in a finalizer. Tagger must wait for that report, including on --continue.
if (providers.gradleProperty("fingerprintReleaseDecision").orNull == "true") {
    // The pinned merge identifies both the original second parent and its imported tree.
    val verifyImport = tasks.register<Exec>("verifyJavascriptImport") {
        commandLine("git", "merge-base", "--is-ancestor", "7c8a003c2a367d8bb5a14bdc8cd65f003dc60883", "HEAD")
    }
    tasks.calculateVersion {
        dependsOn(verifyImport)
        dependsOn("compareRelease", "prepareReleaseComparison", "reportReleaseComparison")
        val result = providers.environmentVariable("GITHUB_OUTPUT")
        forceSnapshot.set(result.map { path ->
            val lines = File(path).readLines()
            require(lines.all { it.matches(Regex("[A-Za-z_][A-Za-z0-9_-]*=.*")) }) { "Invalid GitHub output" }
            when (lines.singleOrNull { it.startsWith("decision=") }) {
                "decision=changed" -> false
                "decision=unchanged" -> true
                else -> error("Expected one changed or unchanged Fingerprint decision")
            }
        })
    }
}

val mavenBuilds = listOf("libraries", "plugins")
fingerprintConfig {
    includedBuilds = mavenBuilds
}

val publicationBaseline = file(providers.gradleProperty("publicationBaseline").getOrElse("build/previous"))
// Staging and uniform release evidence require separate Gradle invocations.
val requestedTasks = gradle.startParameter.taskNames.map { it.removePrefix(":") }
if ("stageSelectivePublication" in requestedTasks) {
    require(requestedTasks.size == 1) { "Stage the plan in a separate Gradle request" }
    require(gradle.startParameter.projectProperties["selectiveKeyring"]?.let { File(it).isAbsolute } == true) {
        "Supply -PselectiveKeyring=/absolute/path/to/trusted-public-keys.gpg"
    }
}
require(!providers.gradleProperty("stageBeforeTag").isPresent && !providers.gradleProperty("selectiveDelivery").isPresent) {
    "Use the approved publication archive for stable delivery"
}

val previousTag = providers.gradleProperty("publicationPreviousTag")
if (previousTag.isPresent) {
    selectivePublication(
        producers = mavenBuilds.toSet(),
        github = providers.provider {
            GitHubComparison(
                providers.environmentVariable("GITHUB_REPOSITORY").get(),
                previousTag.get(),
                providers.gradleProperty("publicationPreviousCommit").get(),
                publicationBaseline,
            )
        },
        uniformManifestSha256 = "5dae060cc07caedcd5f80d7af81a1651005c53e9028b9316d956b6cf4e99e622",
    )
} else {
    selectivePublication(
        previous = publicationBaseline.resolve("release.record"),
        repository = publicationBaseline.resolve("repository"),
    )
}

// Only Maven producers participate in the deployment plan.
fingerprintConfig.includedBuilds.add("javascript")

val inventoryScript = file("gradle/publication_inventory.py")
val publicKeyring = providers.gradleProperty("selectiveKeyring")
val selectiveDirectory = layout.buildDirectory.dir("selective")

fun Exec.publicationInventory() {
    group = "verification"
    executable("python3")
    args(inventoryScript, publicationBaseline)
    val keyring = publicKeyring
    argumentProviders.add(CommandLineArgumentProvider { listOf(keyring.get()) })
}

tasks.register<Exec>("fetchPublicationBaseline") {
    description = "Fetch and verify the recorded versions from Central and the Plugin Portal."
    publicationInventory()
    args("--fetch")
}

tasks.register<Exec>("verifyPublicationBaseline") {
    description = "Verify a signed Central snapshot and its corresponding Plugin Portal files."
    publicationInventory()
}

abstract class InventoryCheck {
    @get:Inject
    abstract val operations: ExecOperations
}

if (!gradle.startParameter.isDryRun && requestedTasks.any { it in listOf("stageSelectivePublication", "planSelectivePublication") }) {
    Files.deleteIfExists(selectiveDirectory.get().file("staged.sha256").asFile.toPath())
}
tasks.named("stageSelectivePublication") {
    val check = objects.newInstance<InventoryCheck>()
    val directory = selectiveDirectory.get().asFile
    val script = inventoryScript
    val baseline = publicationBaseline
    val keyring = publicKeyring
    val verifySignatures = Action<Task> {
        check.operations.exec { commandLine("python3", script, baseline, keyring.get(), "--stage", directory) }
    }
    // The included builds have staged their files when the root task begins.
    // Verify before Fingerprint seals the ZIP and records approval.
    if (previousTag.isPresent) {
        doFirst(verifySignatures)
        val environment = providers.environmentVariable("GITHUB_ENV")
        val archive = approvedArchive
        doLast {
            val digest = MessageDigest.getInstance("SHA-256").digest(archive.get().asFile.readBytes()).toHexString()
            environment.orNull?.let { File(it).appendText("PUBLICATION_APPROVAL=$digest\n") }
        }
    } else doLast(verifySignatures)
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
        dependsOn(javascriptBuild.task(":assemble"))
    }
    val librariesBuild = gradle.includedBuild("libraries")
    val publishableBuilds = listOf(
        librariesBuild,
        gradle.includedBuild("plugins"),
    )
    val pluginsTestBuild = gradle.includedBuild("plugins-test")
    val catalogOwnerBuilds = publishableBuilds + gradle.includedBuild("convention-plugins")
    val includedBuilds = catalogOwnerBuilds + pluginsTestBuild
    val mavenReleasesPaused = providers.of(MavenReleasesPaused::class) {}

    val candidate = project.version.toString()
    val fresh = stable && "release" in requestedTasks
    val recovery = "recoverRelease" in requestedTasks
    val action = if (recovery) providers.environmentVariable("RECOVERY").get() else "release"
    if (fresh || recovery) {
        require(requestedTasks.size == 1 && gradle.startParameter.excludedTaskNames.isEmpty()) {
            "Request the complete release or recovery graph alone"
        }
        if (recovery) {
            require(action in setOf("npm", "verify", "deliver", "staging-clear", "cleared", "accepted")) {
                "Choose a supported recovery action"
            }
        }
        if (action == "npm") {
            require(System.getenv("NPM_COMPLETED") in setOf("true", "false") && !System.getenv("RELEASE_SHA").isNullOrBlank()) {
                "Run prepareNpmRecovery first"
            }
        }
        if (!System.getenv("NPM_RETRY_TARGET").isNullOrBlank()) {
            require(action == "npm" && System.getenv("GITHUB_RUN_ATTEMPT") == "1" && System.getenv("NPM_COMPLETED") == "false") {
                "Authorize an outstanding npm retry in a new npm recovery dispatch"
            }
        }
        require(candidate.matches(Regex("""\d+\.\d+\.\d+"""))) { "Expected a stable release version" }
        require(System.getenv("GITHUB_REF") == "refs/heads/master") { "Stable releases require master" }
    }
    if ("planSelectivePublication" in requestedTasks && previousTag.isPresent) {
        named("planSelectivePublication") {
            val plan = selectiveDirectory.get().file("plan.tsv").asFile
            doLast { logger.lifecycle(plan.readText()) }
        }
    }
    val npmSucceeded = objects.property(Boolean::class.java).convention(false)
    val publish = register("publish") {
        group = "publishing"
        description = "Publishes snapshots or promotes npm after the approved stable release."
        if (stable) {
            dependsOn(javascriptBuild.task(":distributeReleaseNpm"))
            doLast { npmSucceeded.set(true) }
        }
        mustRunAfter(check)
        if (stable && mavenReleasesPaused.get()) {
            logger.lifecycle("Central quota reached. Stable Maven and Gradle plugin publishing paused until ${MavenReleasesPaused.resumeOn} UTC.")
        } else if (!stable) {
            dependsOn(provider { publishableBuilds.map { it.task(":publish") } })
        }
    }
    register("checkRelease") {
        group = "verification"
        dependsOn(assemble, check)
        if (stable) dependsOn(javascriptBuild.task(":verifyRelease"))
        if (stable && providers.environmentVariable("GITHUB_EVENT_NAME").orNull == "push") {
            dependsOn(javascriptBuild.task(":exportPublishingNpm"))
            val previous = providers.environmentVariable("PREVIOUS_VERSION")
            val baseline = publicationBaseline
            val exec = objects.newInstance<InventoryCheck>().operations
            doLast {
                exec.exec { commandLine("python3", "-B", "gradle/publication_release.py", "baseline", previous.get(), baseline) }
            }
        }
    }
    register<Exec>("prepareNpmRecovery") {
        group = "publishing"
        val retry = providers.environmentVariable("RETRY_TARGET").orElse("").get()
        if (retry.isNotBlank()) dependsOn(javascriptBuild.task(":exportPublishingNpm"))
        environment("NPM_RETRY_TARGET", retry)
        environment("RELEASE_VERSION", candidate)
        commandLine("python3", "-B", "gradle/registry.py", ".", "npm-check")
    }
    if (fresh) {
        val preflight = register<Exec>("verifyReleaseHead") {
            commandLine("python3", "-B", "gradle/publication_release.py", "preflight", previousTag.get())
        }
        tag { dependsOn(preflight) }
    }
    val npmRecovery = register("recoverNpm") {
        dependsOn(javascriptBuild.task(":distributeNpm"))
        doLast { npmSucceeded.set(true) }
    }
    val recordNpm = register<Exec>("recordNpmDelivery") {
        val success = npmSucceeded
        val sha = providers.environmentVariable(if (recovery) "RELEASE_SHA" else "GITHUB_SHA")
        if (recovery) mustRunAfter(npmRecovery)
        onlyIf { !recovery || System.getenv("NPM_COMPLETED") == "false" }
        doFirst {
            environment("RELEASE_VERSION", candidate)
            require(fresh || recovery && action == "npm") { "Request release or npm recovery" }
            environment("RELEASE_SHA", sha.get())
            commandLine("python3", "-B", "gradle/registry.py", ".", "record", "npm", if (success.get()) "SUCCESS" else "FAILURE")
        }
    }
    val mavenDelivery = register("distributeMaven") {
        group = "publishing"
        doFirst { require(fresh || recovery) { "Request release or recoverRelease" } }
        val exec = objects.newInstance<InventoryCheck>().operations
        val expected = approval
        val paused = mavenReleasesPaused
        val plugin = providers.environmentVariable("PLUGIN_ID").orElse("")
        doLast {
            exec.distributeMaven(candidate, action, plugin.get(), paused.get(), expected.orNull)
        }
    }
    // Fingerprint exposes strict producer inputs only for an explicit release or tag request.
    if (fresh) distributeAfterPublication()
    register("recoverRelease") {
        group = "publishing"
        if (action == "npm") dependsOn(npmRecovery, recordNpm) else dependsOn(mavenDelivery)
    }
    register<Exec>("updateDependencies") {
        group = "build setup"
        description = "Updates Gradle catalogs, npm dependencies and Kotlin Yarn locks."
        dependsOn("versionCatalogUpdate")
        // Configure Kotlin again so Yarn resolves against the newly written catalogs.
        commandLine(rootDir.resolve("gradlew"), "kotlinUpgradeYarnLock")
    }
    "versionCatalogUpdate" {
        dependsOn(javascriptBuild.task(":updateDependencies"))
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
        dependsOn(javascriptBuild.task(":check"))
        dependsOn(provider { (getTasksByName("check", true) - this).toList() })
        dependsOn(provider { includedBuilds.map { it.task(":check") } })
        finalizedBy("dashboardTestSummary")
    }
    clean {
        dependsOn(javascriptBuild.task(":clean"))
        dependsOn(provider { includedBuilds.map { it.task(":clean") } })
    }
    if (stable) {
        tag {
            dependsOn(assemble, "validateGithubReleaseAssets")
            val coordinated = previousTag.isPresent
            val ref = providers.environmentVariable("GITHUB_REF")
            val archive = approvedArchive
            val expected = approval
            val requested = gradle.startParameter.taskNames.map { it.removePrefix(":") }
            doFirst {
                require(coordinated) { "Prepare a coordinated publication before creating a stable tag" }
                require(expected.isPresent && MessageDigest.getInstance("SHA-256")
                    .digest(archive.get().asFile.readBytes()).toHexString() == expected.get()) {
                    "Stable releases require the reviewed publications.zip"
                }
                require("release" in requested || "tag" in requested) {
                    "Run release explicitly to create a stable tag, or :javascript:distributeNpm for npm recovery"
                }
                require(!ref.isPresent || ref.get() == "refs/heads/master") { "Stable releases require master" }
            }
        }
    }
    release {
        mustRunAfter(check, assemble)
        finalizedBy(publish, currentContributionData)
    }
    currentContributionData {
        mustRunAfter(tag)
    }
}

abstract class StagePluginPublication : Exec() {
    @get:OutputFile
    abstract val repositoryArchive: RegularFileProperty

    @get:Inject
    abstract val fileOperations: FileSystemOperations
}

val stagePluginPublication = tasks.register<StagePluginPublication>("stagePluginPublication") {
    val scripts = fileTree("plugins-test/publication") {
        include("settings.gradle", "local.gradle", "stage.sh")
    }
    val sources = fileTree(".") {
        include("gradle.properties", "gradle/vcu-exclusions.txt", "gradle/libs.versions.toml")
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
    repositoryArchive.set(layout.buildDirectory.file("plugin-repository.zip"))

    // Stage both releases in a private workspace with no old artifacts.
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

val publicationFixture = tasks.register<Sync>("preparePluginPublication") {
    from(zipTree(stagePluginPublication.flatMap { it.repositoryArchive }))
    from(inventoryScript)
    from("plugins-test/publication") { include("consumer/**", "consume.sh", "metadata.py") }
    into(layout.buildDirectory.dir("plugin-publication"))
    // Remove extra files too, even if the archive and previous outputs are unchanged.
    outputs.upToDateWhen { false }
}

val checkPluginMetadata = tasks.register<Exec>("checkPluginMetadata") {
    group = "verification"
    dependsOn(publicationFixture)
    workingDir(publicationFixture.map { it.destinationDir })
    commandLine("python3", "metadata.py")
}

val checkPluginConsumer = tasks.register<Exec>("checkPluginConsumer") {
    group = "verification"
    dependsOn(publicationFixture)
    environment("JAVA_HOME", System.getProperty("java.home"))
    workingDir(publicationFixture.map { it.destinationDir })
    commandLine("bash", "consume.sh", rootDir.resolve("gradlew"))
}

tasks.check {
    dependsOn(checkPluginMetadata, checkPluginConsumer)
}

// Exercise Fingerprint's real descriptor traversal against the same producers as release.
// Only path presence matters to the planner. Signed bytes are checked separately at staging.
val checkPublicationSelection = tasks.register<com.zegreatrob.tools.PlanSelectivePublication>("checkPublicationSelection") {
    group = "verification"
    description = "Trace an Action processor change across the two Maven builds."
    val plan = tasks.named<com.zegreatrob.tools.PlanSelectivePublication>("planSelectivePublication").get()
    roots.set(plan.roots)
    inventories.from(plan.inventories)
    val scratch = temporaryDir
    val baseline = scratch.resolve("previous")
    val local = scratch.resolve("repository")
    previous.set(baseline)
    repository.set(local)
    output.set(layout.buildDirectory.dir("selection-check"))
    uniformVersion.set(project.version.toString())
    candidate.set("next-release")
    outputs.upToDateWhen { false }
    doFirst {
        baseline.mkdirs()
        roots.get().forEach { (build, root) ->
            val manifest = inventories.files.single { it.parentFile.parentFile == File(root) }
            val lines = manifest.readLines()
            baseline.resolve("$build.tsv").printWriter().use { writer ->
                writer.println(lines.first())
                lines.drop(1).forEach { line ->
                    val row = line.split('\t')
                    val (_, _, _, group, artifact) = row
                    val version = row[5]
                    val classifier = row[7].takeIf(String::isNotEmpty)?.let { "-$it" }.orEmpty()
                    val directory = local.resolve("${group.replace('.', '/')}/$artifact/$version")
                    directory.mkdirs()
                    directory.resolve("$artifact-$version$classifier.${row[6]}").createNewFile()
                    writer.println(if (artifact == "action-processor-jvm" && row[6] == "jar" && classifier.isEmpty()) {
                        line.substringBeforeLast('\t') + "\t" + "0".repeat(64)
                    } else line)
                }
            }
        }
    }
    doLast {
        val advanced = output.file("plan.tsv").get().asFile.readLines().drop(1)
            .map { it.split('\t') }.filter { it[2] == "advance" }.map { it[0].substringAfter(':') }.toSet()
        check(advanced == setOf(
            "action-processor-jvm", "action-processor", "action-mint-plugin",
            "com.zegreatrob.testmints.action-mint.gradle.plugin", "testmints-bom",
        )) { "Unexpected processor release: $advanced" }
    }
}
tasks.check { dependsOn(checkPublicationSelection) }

val checkDistributionHistory = tasks.register<Exec>("checkDistributionHistory") {
    group = "verification"
    description = "Check release commit status reads and writes with local GitHub responses."
    commandLine("python3", "-B", "gradle/test_registry.py")
}
tasks.check { dependsOn(checkDistributionHistory) }
