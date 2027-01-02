import com.zegreatrob.testmints.plugins.PublicationInventory
import com.zegreatrob.testmints.plugins.prepareBaseline
import com.zegreatrob.testmints.plugins.recordNpmDelivery
import com.zegreatrob.testmints.plugins.verifyPluginMetadata
import com.zegreatrob.testmints.plugins.verifyReleaseHead
import com.zegreatrob.tools.tagger.CalculateVersion
import com.zegreatrob.tools.tagger.TaggerExtension
import com.zegreatrob.testmints.plugins.distributeAfterPublication
import com.zegreatrob.testmints.plugins.distributeMaven
import com.zegreatrob.testmints.plugins.publishReleaseCandidate
import com.zegreatrob.tools.CompareReleaseTask
import com.zegreatrob.tools.archive.GitHubComparison
import com.zegreatrob.tools.includedPublicationManifest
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
    alias(libs.plugins.com.zegreatrob.tools.tagger) apply false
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

val requestedTasks = gradle.startParameter.taskNames.map { it.removePrefix(":") }
val recovery = providers.environmentVariable("GITHUB_EVENT_NAME").orNull == "workflow_dispatch"
if (!recovery) pluginManager.apply("com.zegreatrob.tools.tagger")
val stable = !version.toString().contains("SNAPSHOT")
val npmCandidate = layout.projectDirectory.file(
    providers.gradleProperty("version").map { "javascript/.release/continuous-excellence-testmints-js-$it.tgz" },
)
if (!recovery && stable) publishReleaseCandidate(npmCandidate)
val approvedArchive = layout.buildDirectory.file("publications.zip")
val approval = providers.environmentVariable("PUBLICATION_APPROVAL")

if (!recovery) configure<TaggerExtension> {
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

abstract class PublicationTools {
    @get:Inject
    abstract val operations: ExecOperations
}
val operations = objects.newInstance<PublicationTools>().operations

val publicationBaseline = file(providers.gradleProperty("publicationBaseline").getOrElse("build/previous"))

// Fingerprint reports in a finalizer. Tagger must wait for that report, including on --continue.
if (providers.gradleProperty("fingerprintReleaseDecision").orNull == "true") {
    // The pinned merge identifies both the original second parent and its imported tree.
    val verifyImport = tasks.register<Exec>("verifyJavascriptImport") {
        commandLine("git", "merge-base", "--is-ancestor", "7c8a003c2a367d8bb5a14bdc8cd65f003dc60883", "HEAD")
    }
    tasks.named<CompareReleaseTask>("compareRelease") {
        github.convention(true)
        reports.convention(CompareReleaseTask.Reports.ALL)
    }
    tasks.named<CalculateVersion>("calculateVersion") {
        exportToGithubEnv.set(true)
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

if (requestedTasks.any { it == "determineReleaseVersion" || it == "preparePublicationBaseline" }) {
    require(providers.gradleProperty("fingerprintReleaseDecision").orNull == "true") { "Supply -PfingerprintReleaseDecision=true" }
    require(version.toString().matches(Regex("""\d+\.\d+\.\d+"""))) { "Supply the previous release as -Pversion" }
}

val preparePublicationBaseline = tasks.register("preparePublicationBaseline") {
    group = "publishing"
    dependsOn("calculateVersion")
    val previous = project.version.toString()
    val baseline = publicationBaseline
    val env = providers.environmentVariable("GITHUB_ENV")
    val exec = operations
    onlyIf("Tagger selected a stable version") {
        val candidate = File(env.get()).readLines().single { it.startsWith("TAGGER_VERSION=") }.substringAfter('=')
        "SNAPSHOT" !in candidate
    }
    doLast { exec.prepareBaseline(baseline, previous) }
}

tasks.register("determineReleaseVersion") {
    group = "versioning"
    description = "Compare the previous release, calculate the candidate and prepare its stable Maven baseline."
    dependsOn(preparePublicationBaseline)
}

val mavenBuilds = listOf("libraries", "plugins")
fingerprintConfig {
    includedBuilds = mavenBuilds
}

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

// Fingerprint 6.2 reads the plan while configuring staging. Both requests must run alone.
tasks.register("planPublication") {
    group = "publishing"
    description = "Plan Maven versions, then stage and verify the signed archive."
    val comparison = providers.environmentVariable("COMPARISON_VERSION")
    val candidate = providers.environmentVariable("TAGGER_VERSION")
    val baseline = publicationBaseline
    val keyring = baseline.resolve("release.gpg")
    val previous = previousTag
    val commit = providers.gradleProperty("publicationPreviousCommit")
    val exec = operations
    val offline = gradle.startParameter.isOffline
    doLast {
        val stableVersion = Regex("""\d+\.\d+\.\d+""")
        require(candidate.get().matches(stableVersion) && comparison.get().matches(stableVersion))
        fun runFingerprint(task: String, option: String) {
            exec.exec {
                commandLine(
                    "./gradlew", "--no-configuration-cache", "-Pversion=${comparison.get()}",
                    "-PpublicationBaseline=$baseline", "-PpublicationPreviousTag=${previous.get()}",
                    "-PpublicationPreviousCommit=${commit.get()}", task, option,
                )
                if (offline) args("--offline")
            }
        }
        runFingerprint(":planSelectivePublication", "--candidate=${candidate.get()}")
        runFingerprint(":stageSelectivePublication", "-PselectiveKeyring=$keyring")
    }
}

// Only Maven producers participate in the deployment plan.
fingerprintConfig.includedBuilds.add("javascript")

val publicKeyring = providers.gradleProperty("selectiveKeyring")
val selectiveDirectory = layout.buildDirectory.dir("selective")

fun inventoryTask(name: String, action: PublicationInventory.() -> Unit) = tasks.register(name) {
    group = "verification"
    val exec = operations
    val baseline = publicationBaseline
    val keyring = publicKeyring
    doLast { PublicationInventory(exec, baseline, File(keyring.get())).action() }
}
inventoryTask("fetchPublicationBaseline") { fetch() }
inventoryTask("verifyPublicationBaseline") { verify() }

if (!gradle.startParameter.isDryRun && requestedTasks.any { it in listOf("stageSelectivePublication", "planSelectivePublication") }) {
    Files.deleteIfExists(selectiveDirectory.get().file("staged.sha256").asFile.toPath())
}
tasks.named("stageSelectivePublication") {
    val exec = operations
    val directory = selectiveDirectory.get().asFile
    val baseline = publicationBaseline
    val keyring = publicKeyring
    val verifySignatures = Action<Task> {
        PublicationInventory(exec, baseline, File(keyring.get())).review(directory)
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
    val fresh = !recovery && stable && "release" in requestedTasks
    val action = if (recovery) providers.environmentVariable("RELEASE_ACTION").getOrElse("") else "release"
    if (fresh || recovery && "release" in requestedTasks) {
        require(requestedTasks.size == 1 && gradle.startParameter.excludedTaskNames.isEmpty()) {
            "Request the complete release graph alone"
        }
        if (recovery) {
            require(action in setOf("npm", "verify", "deliver", "staging-clear", "cleared", "accepted"))
        }
        if (!System.getenv("NPM_RETRY_TARGET").isNullOrBlank()) {
            require(action == "npm" && System.getenv("GITHUB_RUN_ATTEMPT") == "1") {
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
    if (fresh) {
        val preflight = register("verifyReleaseHead") {
            val exec = operations
            val previous = previousTag
            doLast { exec.verifyReleaseHead(previous.get()) }
        }
        named("tag") { dependsOn(preflight) }
    }
    val npmRecovery = register("recoverNpm") {
        dependsOn(javascriptBuild.task(":distributeNpm"))
        doLast { npmSucceeded.set(true) }
    }
    val recordNpm = register("recordNpmDelivery") {
        val exec = operations
        val state = javascriptBuild.projectDir.resolve("build/npm/recovery")
        val success = npmSucceeded
        if (recovery) {
            mustRunAfter(npmRecovery)
            onlyIf { state.resolve("completed").takeIf { it.exists() }?.readText() == "false" }
        }
        doLast {
            require(fresh || recovery && action == "npm") { "Request release or npm recovery" }
            val commit = if (recovery) state.resolve("commit").readText() else System.getenv("GITHUB_SHA")
            exec.recordNpmDelivery(candidate, commit, success.get())
        }
    }
    val mavenDelivery = register("distributeMaven") {
        group = "publishing"
        val exec = operations
        val expected = approval
        val paused = mavenReleasesPaused
        val plugin = providers.environmentVariable("PLUGIN_ID").orElse("")
        doLast {
            require(fresh || recovery && "release" in requestedTasks) { "Request release" }
            exec.distributeMaven(candidate, action, plugin.get(), paused.get(), expected.orNull)
        }
    }
    if (fresh) distributeAfterPublication()
    if (recovery) register("release") {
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
        dependsOn(assemble)
        if (stable && providers.gradleProperty("version").isPresent) dependsOn(javascriptBuild.task(":verifyRelease"))
        dependsOn(javascriptBuild.task(":check"))
        dependsOn(provider { (getTasksByName("check", true) - this).toList() })
        dependsOn(provider { includedBuilds.map { it.task(":check") } })
        finalizedBy("dashboardTestSummary")
    }
    clean {
        dependsOn(javascriptBuild.task(":clean"))
        dependsOn(provider { includedBuilds.map { it.task(":clean") } })
    }
    if (!recovery && stable) {
        named("tag") {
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
    if (!recovery) named("release") {
        mustRunAfter(check, assemble)
        finalizedBy(publish, currentContributionData)
    }
    if (!recovery) currentContributionData {
        mustRunAfter("tag")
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
    from("plugins-test/publication") { include("consumer/**", "consume.sh") }
    into(layout.buildDirectory.dir("plugin-publication"))
    // Remove extra files too, even if the archive and previous outputs are unchanged.
    outputs.upToDateWhen { false }
}

val checkPluginMetadata = tasks.register("checkPluginMetadata") {
    group = "verification"
    dependsOn(publicationFixture)
    val repository = layout.buildDirectory.dir("plugin-publication/repository")
    doLast { verifyPluginMetadata(repository.get().asFile) }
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
    for (producer in mavenBuilds) {
        roots.put(producer, gradle.includedBuild(producer).projectDir.absolutePath)
        inventories.from(project.includedPublicationManifest(producer))
    }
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
